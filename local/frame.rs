//! The host supplies requestAnimationFrame timestamps, screen size, input
//! and visibility. All simulation intervals are in seconds, never media time.
use super::{
    IO, RefCell, clamp,
    motion::{delta, ease, length, unit},
};
#[derive(Default)]
struct Frame {
    steps: usize,
    step: f64,
    dialog: bool,
    browsing: bool,
}
thread_local! {static FRAME:RefCell<Frame>=RefCell::new(Frame::default());}
#[unsafe(no_mangle)]
pub extern "C" fn begin_frame(
    stamp: f64,
    last: f64,
    guided: bool,
    watch: bool,
    rate: f64,
    dialog: bool,
    browsing: bool,
) {
    let ms = if last == 0. { 16. } else { stamp - last };
    let elapsed = clamp(ms / 1000., 0.001, if guided { 1. } else { 0.32 });
    let speed = if [0.5, 1., 2., 3.].contains(&rate) {
        rate
    } else {
        1.
    };
    let dt = if watch { elapsed.min(0.21) } else { elapsed } * speed;
    let steps = (dt / 0.09).ceil() as usize;
    FRAME.with_borrow_mut(|f| {
        *f = Frame {
            steps,
            step: dt / steps as f64,
            dialog,
            browsing,
        }
    });
    IO.with_borrow_mut(|s| {
        s[0] = elapsed;
        s[1] = dt;
    });
}
// Emit one step at a time so a newly opened dialog can interrupt this frame.
// 1 advances the clock, 2 also updates the world, 3 also moves the player.
#[unsafe(no_mangle)]
pub extern "C" fn next_step() -> u32 {
    FRAME.with_borrow_mut(|f| {
        if f.steps == 0 {
            return 0;
        }
        f.steps -= 1;
        IO.with_borrow_mut(|s| s[0] = f.step);
        if !f.dialog {
            3
        } else if f.browsing {
            2
        } else {
            1
        }
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn finish_frame(
    stamp: f64,
    elapsed: f64,
    mobile: bool,
    gpu: bool,
    active: bool,
    automatic: bool,
    browsing: bool,
    traffic: bool,
) -> f64 {
    IO.with_borrow_mut(|s| {
        if automatic && active {
            s[0] += elapsed;
            s[1] += 1.;
            if s[1] >= 25. || s[0] > 0.45 && s[1] >= 4. {
                let rate = s[1] / s[0];
                if rate < 14. && s[2] < 0.85 {
                    s[3] = 1.;
                }
                if rate > (if mobile { 26. } else { 46. }) && s[2] >= 0.98 {
                    s[3] = 0.;
                }
                let (slow, fast) = if mobile {
                    (23., 27.)
                } else if gpu {
                    (42., 55.)
                } else {
                    (26., 38.)
                };
                if rate < 19. {
                    s[2] = (s[2] - 0.2).max(0.58);
                } else if rate < slow {
                    s[2] = (s[2] - 0.1).max(0.58);
                } else if rate > fast {
                    s[2] = (s[2] + 0.075).min(1.);
                }
                s[0] = 0.;
                s[1] = 0.;
            }
        }
    });
    stamp
        + if browsing {
            100.
        } else if mobile {
            if gpu {
                32.
            } else if active {
                40.
            } else {
                66.
            }
        } else if active {
            0.
        } else if traffic {
            16.
        } else if gpu {
            33.
        } else {
            66.
        }
}
#[unsafe(no_mangle)]
pub extern "C" fn resolution(
    w: f64,
    h: f64,
    density: f64,
    pixels: f64,
    dpr: f64,
    scale: f64,
    rate: f64,
    flags: u32,
) -> f64 {
    let mobile = flags & 1 != 0;
    let gpu = flags & 2 != 0;
    let high = flags & 4 != 0;
    let portrait = flags & 8 != 0;
    let lite = flags & 16 != 0;
    let sharp = flags & 32 != 0;
    let watch = flags & 64 != 0;
    let budget = if portrait {
        480000.
    } else if gpu {
        if mobile { pixels.min(950000.) } else { pixels }
    } else if mobile {
        if high { 270000. } else { 175000. }
    } else if high {
        if sharp {
            1950000.
        } else if lite {
            490000.
        } else {
            925000.
        }
    } else if sharp {
        975000.
    } else if lite {
        280000.
    } else {
        525000.
    };
    let ratio = if portrait {
        clamp(density, 1., 1.6)
    } else if gpu {
        dpr.min(density.max(if lite {
            1.
        } else if sharp {
            1.5
        } else {
            1.2
        }))
    } else if high {
        if sharp {
            2.35
        } else if lite {
            1.2
        } else {
            1.9
        }
    } else if sharp {
        1.32
    } else {
        1.
    };
    let motion = if watch {
        scale.max(if gpu {
            0.69
        } else if rate < 1. {
            1.
        } else {
            0.85
        })
    } else {
        scale
    };
    ratio.min(2.).min((budget / (w * h)).sqrt())
        * if !high && !sharp && !lite { motion } else { 1. }
}
fn smooth(t: f64) -> f64 {
    let t = unit(t);
    t * t * (3. - 2. * t)
}
#[unsafe(no_mangle)]
pub extern "C" fn camera(
    first: bool,
    tilt: f64,
    yaw: f64,
    zoom: f64,
    cart: bool,
    aspect: f64,
    framing: f64,
    facade: f64,
    x: f64,
    z: f64,
) {
    IO.with_borrow_mut(|s| {
        if first {
            s[..5].copy_from_slice(&[tilt, yaw, 0., 1.61, clamp(76. / aspect, 63., 83.)]);
            return;
        }
        let narrow = aspect < 1.1;
        let normal = smooth(tilt / 0.257);
        let up = smooth(-tilt / 1.32);
        let lobby = smooth(1. - length(x, z - 6.2) / 4.6) * smooth(yaw.cos());
        let side = if cart { -0.45 * (1. - facade) } else { 0. };
        let dist = zoom * (if narrow { 1.09 } else { 1. }) * (1. - framing)
            + (if narrow { 1.88 } else { 2.04 }) * framing;
        let follow = dist * (1. - up) + 0.43 * up;
        let offset = (if narrow { 0.045 } else { 0. }) + (if cart { 0.105 } else { 0. });
        let pitch = tilt
            + ((offset * (1. - lobby) - 0.116 * lobby) * (1. - framing) - 0.133 * framing) * normal;
        let target = (if cart { 1.19 } else { 1.635 }) - 0.347 * framing;
        let aim = target + (1.92 - target) * lobby * (1. - up);
        let slope = pitch.max(0.).tan();
        let r = if slope > 0. {
            follow.min((5.35 - aim) / slope)
        } else {
            follow
        };
        let fov = if narrow {
            68.
        } else {
            (49. + lobby * 14.).max(if aspect < 1.52 { 57. } else { 49. })
        };
        s[..5].copy_from_slice(&[pitch, yaw + side * (1. - lobby), r, aim + slope * r, fov]);
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn look(dt: f64, drag: bool, rotate: f64, vertical: f64, first: bool) -> f64 {
    IO.with_borrow_mut(|s| {
        if vertical != 0. {
            s[4] = clamp(
                s[4] + vertical * dt * 1.65,
                -1.45,
                if first { 1.27 } else { 0.89 },
            );
        }
        s[3] += rotate * dt * 2.7;
        let turn = delta(s[0], s[3]);
        let limit = dt * (if drag { 16. } else { 4.8 });
        s[0] += clamp(turn * ease(if drag { 35. } else { 11. }, dt), -limit, limit);
        s[1] += (s[4] - s[1]) * ease(26., dt);
        s[2] += (s[5] - s[2]) * ease(14., dt);
        turn
    })
}
// The camera position is anchored to the animated head for close-ups.
#[unsafe(no_mangle)]
pub extern "C" fn follow(dt: f64, cut: bool, aspect: f64, size: f64, flags: u32) {
    IO.with_borrow_mut(|s| {
        let portrait = flags & 1 != 0;
        let front = flags & 2 != 0;
        let full = flags & 4 != 0;
        let tight = flags & 8 != 0;
        let face = flags & 16 != 0;
        let actor = flags & 32 != 0;
        let shelf = flags & 64 != 0;
        let pay = flags & 128 != 0;
        let push = flags & 256 != 0;
        let yaw = s[2];
        let scale = clamp(1. / aspect.max(0.42), 1., 1.7);
        s[3] = if cut {
            yaw
        } else {
            s[3] + delta(s[3], yaw) * ease(if shelf { 10. } else { 3.6 }, dt)
        };
        let (si, co) = s[3].sin_cos();
        let (x, z) = (s[0], s[1]);
        let place = |u: f64, y: f64, d: f64| [x + u * co + d * si, y, z + d * co - u * si];
        let (eye, aim) = if portrait {
            let turn = s[5]
                + (if front { 0. } else { std::f64::consts::PI })
                + if tight {
                    if front { 0.08 } else { -0.09 }
                } else if front {
                    if push { 0.46 } else { 0.13 }
                } else {
                    -0.13
                };
            let angle = if cut {
                turn
            } else {
                s[4] + delta(s[4], turn) * ease(9., dt)
            };
            s[4] = angle;
            let distance = size
                * if face {
                    (0.30 / aspect).max(if aspect < 1.1 { 0.59 } else { 0.69 })
                } else if tight {
                    if aspect < 1.1 { 1.01 } else { 1.17 }
                } else {
                    (if full { 2.77 } else { 1.24 }) * clamp(0.59 / aspect, 1., 1.36)
                };
            let y = if full {
                0.70
            } else if face {
                1.59
            } else if tight {
                if aspect < 1.1 { 1.36 } else { 1.322 }
            } else {
                1.294
            };
            let aim = if actor {
                [s[6], s[7], s[8]]
            } else {
                [x, y * size, z]
            };
            let height = if face {
                aim[1]
                    + if actor && front {
                        s[9] * 0.45 * distance
                    } else {
                        0.
                    }
            } else {
                (if full { 1.22 } else { 1.53 }) * size
            };
            (
                [
                    aim[0] + angle.sin() * distance,
                    height,
                    aim[2] + angle.cos() * distance,
                ],
                aim,
            )
        } else if pay {
            (
                [-1.83 * scale, 2.044, s[10] + 1.229 + 0.12 * scale],
                [0., 1.164, s[10] + 0.552],
            )
        } else if shelf {
            (
                place(-1.43 * scale, 1.76, 0.125 * scale),
                place(-0.032, 1.231, -0.337),
            )
        } else {
            (
                place(-1.37 * scale, 2.16, 2.522 * scale),
                place(0., 1.018, -0.223),
            )
        };
        s[11..14].copy_from_slice(&eye);
        s[14..17].copy_from_slice(&aim);
        s[17] = if cut || portrait {
            1.
        } else {
            ease(if pay || shelf { 8.4 } else { 5.3 }, dt)
        };
    })
}
