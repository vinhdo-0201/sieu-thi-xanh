//! A single call integrates an entire display interval. The shared slice holds
//! (position, heading, gait, speed, turn, lean, braking, weight, run, velocity,
//! remaining metres, cruise speed) followed by interleaved waypoint pairs.
use super::{ENGINE, Floor, IO, Point, clamp, sq};
use std::f64::consts::TAU;

pub(super) fn delta(a: f64, b: f64) -> f64 {
    let (s, c) = (b - a).sin_cos();
    s.atan2(c)
}
pub(super) fn ease(rate: f64, dt: f64) -> f64 {
    1. - (-rate * dt).exp()
}
pub(super) fn length(x: f64, z: f64) -> f64 {
    sq(x, z).sqrt()
}
pub(super) fn unit(x: f64) -> f64 {
    clamp(x, 0., 1.)
}
pub(super) fn nonzero(x: f64) -> f64 {
    if x == 0. { 1. } else { x }
}
impl Point {
    pub(super) fn read(data: &[f64], i: usize) -> Self {
        Self {
            x: data[i],
            z: data[i + 1],
        }
    }
    pub(super) fn dist(self, q: Self) -> f64 {
        length(q.x - self.x, q.z - self.z)
    }
    fn toward(self, q: Self, t: f64) -> Self {
        Self {
            x: self.x + (q.x - self.x) * t,
            z: self.z + (q.z - self.z) * t,
        }
    }
}

#[unsafe(no_mangle)]
pub extern "C" fn walkable(x: f64, z: f64, pad: f64, role: usize) -> bool {
    ENGINE.with_borrow(|e| e.floor.open(Point { x, z }, pad, role))
}
#[unsafe(no_mangle)]
pub extern "C" fn segment(x: f64, z: f64, bx: f64, bz: f64, pad: f64, role: usize) -> bool {
    ENGINE.with_borrow(|e| {
        e.floor
            .clear(Point { x, z }, Point { x: bx, z: bz }, pad, role)
    })
}

// Fillet bends with 8 samples, reducing radius until the whole turn is safe.
// Reserve the input ahead of the output to keep the exchange allocation fixed.
#[unsafe(no_mangle)]
pub extern "C" fn bends(count: usize, role: usize, pad: f64) -> usize {
    IO.with_borrow_mut(|buf| {
        ENGINE.with_borrow(|eng| {
            let f = &eng.floor;
            let (src, out) = buf.split_at_mut(2 * (count + 1));
            let mut last = Point::read(src, 0);
            let mut n = 0;
            let mut append = |p: Point| {
                out[2 * n] = p.x;
                out[2 * n + 1] = p.z;
                n += 1;
            };
            for i in 1..count {
                let a = Point::read(src, i * 2 - 2);
                let b = Point::read(src, i * 2);
                let c = Point::read(src, i * 2 + 2);
                let u = a.dist(b);
                let v = b.dist(c);
                let mut r = 0.66_f64.min(0.42 * u).min(0.42 * v);
                let mut arc = [Point::default(); 9];
                let mut rounded = false;
                while r > 0.025 {
                    let start = b.toward(a, r / u);
                    let end = b.toward(c, r / v);
                    let mut prev = last;
                    if f.clear(end, c, pad, role)
                        && arc.iter_mut().enumerate().all(|(j, q)| {
                            let t = j as f64 / 8.;
                            *q = start.toward(b, t).toward(b.toward(end, t), t);
                            let valid = f.clear(prev, *q, pad, role);
                            prev = *q;
                            valid
                        })
                    {
                        for p in arc {
                            append(p);
                        }
                        last = prev;
                        rounded = true;
                        break;
                    }
                    r *= 0.5;
                }
                if !rounded {
                    append(b);
                    last = b;
                }
            }
            n
        })
    })
}
struct Walker<'a> {
    position: Point,
    velocity: Point,
    speed: f64,
    left: f64,
    cruise: f64,
    angle: f64,
    route: &'a [f64],
    staff: usize,
    pad: f64,
    pace: f64,
    loaded: bool,
    register: bool,
}
impl Walker<'_> {
    fn follow(&mut self, h: f64) {
        let q = Point::read(self.route, 0);
        let turn = delta(
            self.angle,
            (q.x - self.position.x).atan2(q.z - self.position.z),
        )
        .abs();
        let cap = if self.register && self.left < 2.8 {
            1.55
        } else if self.route.len() > 2 && self.position.dist(q) < 0.58 {
            self.pace.min(1.88)
        } else if self.loaded {
            2.18
        } else {
            self.pace
        };
        let target = cap.min((12. * self.left).sqrt()) * (1. - 0.82 * unit((turn - 0.45) / 1.7));
        let dv = h * if target > self.cruise { 10. } else { 13. };
        let old = self.cruise;
        self.cruise += clamp(target - old, -dv, dv);
        let mut travel = h * (old + self.cruise) * 0.5;
        while !self.route.is_empty() {
            let q = Point::read(self.route, 0);
            let d = self.position.dist(q);
            if d > travel + 1e-8 && self.left > 0.0003 {
                self.position = self.position.toward(q, travel / d);
                self.left = (self.left - travel).max(0.);
                return;
            }
            self.position = q;
            self.left = (self.left - d).max(0.);
            travel = (travel - d).max(0.);
            self.route = &self.route[2..];
        }
        self.cruise = 0.;
    }
    fn manual(&mut self, f: &Floor, h: f64, input: Point, strength: f64, aim: f64) {
        let speed = strength * (1. - 0.81 * unit((delta(self.angle, aim).abs() - 0.65) / 1.54));
        let to = Point {
            x: input.x * speed,
            z: input.z * speed,
        };
        let v = self.velocity;
        let limit = h * if speed == 0. {
            19.5
        } else if to.x * v.x + to.z * v.z < 0. {
            22.
        } else {
            15.8
        };
        let t = if v.dist(to) > limit {
            limit / v.dist(to)
        } else {
            1.
        };
        self.velocity = v.toward(to, t);
        if v.x != 0. || v.z != 0. || to.x != 0. || to.z != 0. {
            self.position = f.slide(
                self.position,
                (v.x + self.velocity.x) * h * 0.5,
                (v.z + self.velocity.z) * h * 0.5,
                self.pad,
                self.staff,
            );
        }
    }
}
#[unsafe(no_mangle)]
pub extern "C" fn advance(
    dt: f64,
    x: f64,
    z: f64,
    yaw: f64,
    sprint: bool,
    pace: f64,
    staff: usize,
    pad: f64,
    loaded: bool,
    register: bool,
    n: usize,
) -> usize {
    IO.with_borrow_mut(|buf| {
        ENGINE.with_borrow(|e| {
            let (s, route) = buf.split_at_mut(14);
            let mut w = Walker {
                position: Point::read(s, 0),
                angle: s[2],
                speed: s[4],
                velocity: Point::read(s, 10),
                left: s[12],
                cruise: s[13],
                route: &route[..2 * n],
                staff,
                pad,
                pace,
                loaded,
                register,
            };
            let count = (dt * 120.).ceil() as usize;
            let h = dt / (count as f64);
            let len = length(x, z);
            let aim = yaw + x.atan2(z);
            let (si, co) = yaw.sin_cos();
            let input = Point {
                x: (co * x + si * z) / nonzero(len),
                z: (co * z - si * x) / nonzero(len),
            };
            let strength = unit((len - 0.085) / 0.915)
                * if loaded {
                    1.97
                } else if sprint {
                    3.68
                } else {
                    2.19
                };
            let (e10, e12, e14, e22) = (ease(10., h), ease(12., h), ease(14., h), ease(22., h));
            for _ in 0..count {
                let p = w.position;
                let prev = w.speed;
                let guided = !w.route.is_empty();
                if guided {
                    w.follow(h);
                } else {
                    w.manual(&e.floor, h, input, strength, aim);
                }
                let dx = w.position.x - p.x;
                let dz = w.position.z - p.z;
                let d = length(dx, dz);
                w.speed = d / h;
                if guided {
                    w.velocity = if w.route.is_empty() {
                        Point::default()
                    } else {
                        Point {
                            x: dx / h,
                            z: dz / h,
                        }
                    };
                }
                let turn = if w.speed > 0.025 {
                    delta(w.angle, dx.atan2(dz))
                } else {
                    0.
                };
                s[5] = if guided
                    && w.route.len() > 2
                    && w.position.dist(Point::read(w.route, 0)) < 0.15 * w.speed
                {
                    delta(
                        w.angle,
                        (w.route[2] - w.position.x).atan2(w.route[3] - w.position.z),
                    )
                } else if !guided && len > 0.085 {
                    delta(w.angle, aim)
                } else {
                    turn
                };
                w.angle += clamp(turn * e14, -8.4 * h, 8.4 * h);
                s[6] += (clamp(turn, -0.75, 0.75) * (w.speed / 2.).min(1.) - s[6]) * e10;
                s[7] += (clamp((prev - w.speed) / (12. * h), -1., 1.) - s[7]) * e10;
                s[8] += (unit(w.speed / 1.47) - s[8]) * e22;
                s[9] += (unit((w.speed - 2.2) / 1.15) - s[9]) * e12;
                s[3] =
                    (s[3] + d * TAU / (s[8].max(0.14) * (0.69 + 0.84 * s[8] + 1.01 * s[9]))) % TAU;
            }
            s[0] = w.position.x;
            s[1] = w.position.z;
            s[2] = w.angle;
            s[4] = w.speed;
            s[10] = w.velocity.x;
            s[11] = w.velocity.z;
            s[12] = w.left;
            s[13] = w.cruise;
            n - w.route.len() / 2
        })
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn face(target: f64, dt: f64) -> bool {
    IO.with_borrow_mut(|s| {
        let d = delta(s[2], target);
        let rot = clamp(d * ease(15., dt), -6.2 * dt, 6.2 * dt);
        s[2] += rot;
        s[3] = (s[3] + rot.abs() * 2.4) % TAU;
        s[5] = d;
        s[6] += (clamp(d, -0.29, 0.29) - s[6]) * ease(10., dt);
        s[8] = s[8].max(0.28 * unit(d.abs()));
        delta(s[2], target).abs() < 0.042
    })
}
