//! Interaction and camera queries. Inputs use the same metre units and door
//! coordinates as navigation. Video decode and audio playback stay in the browser.
use super::{
    IO, clamp,
    motion::{delta, ease, length, unit},
    sq,
};
fn smooth(t: f64) -> f64 {
    let x = unit(t);
    x * x * (3. - 2. * x)
}
#[unsafe(no_mangle)]
pub extern "C" fn doorway(
    dt: f64,
    z: f64,
    span: f64,
    amount: f64,
    front: bool,
    staff: bool,
    count: usize,
) -> f64 {
    IO.with_borrow_mut(|s| {
        let open = (front || staff)
            && s[..count * 2]
                .chunks_exact(2)
                .any(|p| p[0].abs() < span + 1.1 && (p[1] - z).abs() < 2.24);
        let travel = (dt * if open { 3.54 } else { 1.91 }).min(1.);
        let next = amount + clamp((if open { 1. } else { 0. }) - amount, -travel, travel);
        s[0] = span * (0.5 + smooth(next));
        next
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn sound(x: f64, z: f64, sx: f64, sz: f64, front: f64, back: f64) -> f64 {
    let depth = (front - z).min(z - back).min(15.12 - x.abs());
    smooth(depth / 1.35) / (1. + sq(x - sx, z - sz) / 25.)
}
#[unsafe(no_mangle)]
pub extern "C" fn tv_ray(
    ex: f64,
    ey: f64,
    ez: f64,
    dx: f64,
    dy: f64,
    dz: f64,
    x: f64,
    y: f64,
    z: f64,
    w: f64,
    h: f64,
    side: f64,
) -> f64 {
    if dz * side >= -0.0001 {
        return f64::INFINITY;
    }
    let t = (z - ez) / dz;
    if t >= 0. && (ey + dy * t - y).abs() <= h / 2. && (ex + dx * t - x).abs() < w / 2. {
        t
    } else {
        f64::INFINITY
    }
}
#[unsafe(no_mangle)]
pub extern "C" fn tv_hidden(
    ex: f64,
    ey: f64,
    ez: f64,
    px: f64,
    pz: f64,
    x: f64,
    y: f64,
    z: f64,
    w: f64,
    h: f64,
    side: f64,
) -> bool {
    let bottom = y - h / 2. - 0.08;
    let depth = (ez - z) * side;
    let reach = (ez - pz) * side;
    if ey < bottom || depth > 0.12 && reach <= depth {
        return false;
    }
    let t = if depth <= 0.12 { 0. } else { depth / reach };
    ey + (1.65 - ey) * t >= bottom && (ex + (px - ex) * t - x).abs() < w / 2. + 0.1
}
// Place the camera relative to the shopper, truck, facade or checkout.
#[unsafe(no_mangle)]
pub extern "C" fn view_pose(first: bool, cart: bool, counter: bool) {
    IO.with_borrow_mut(|s| {
        let (pitch, orbit, r, height) = (s[0], s[1], s[2], s[3]);
        let (bay, facade, yaw, tilt) = (s[8], s[9], s[10], s[11]);
        let (mut x, mut y, mut z) = (s[4] + orbit.sin() * r, height, s[5] + orbit.cos() * r);
        let (mut rx, mut ry) = (-pitch, orbit);
        if first && cart {
            x = s[6];
            z = s[7];
        }
        if !first && bay > 0.001 {
            let t = smooth(bay) * unit(1. - (tilt - 0.257).abs() * 3.88);
            x += (-4.41 - x) * t;
            y += (2.39 - y) * t;
            z += (-9.72 - z) * t;
            rx = -pitch * (1. - t) - 0.18 * t;
            ry = yaw + delta(yaw, (-4.70_f64).atan2(3.88)) * t;
        }
        if !first && facade > 0.001 {
            let t = smooth(facade) * unit(1. + tilt);
            y += (3.55 - y) * t;
            z += yaw.cos() * 4.46 * t;
            x += yaw.sin() * 4.46 * t;
            rx += (-clamp(tilt - 0.134, -1.45, 0.89) - rx) * t;
        }
        if counter {
            s[..5].copy_from_slice(&[-0.32, 1.597, -3.57, -0.106, -0.247]);
        } else {
            s[..5].copy_from_slice(&[x, y, z, rx, ry]);
        }
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn orbit(
    dt: f64,
    radius: f64,
    fov: f64,
    aspect: f64,
    front: f64,
    back: f64,
    tv: bool,
    gate: bool,
    width: f64,
) {
    IO.with_borrow_mut(|s| {
        let u = if dt < 0. {
            1.
        } else {
            ease(19., clamp(dt, 0., 0.1))
        };
        for i in 0..3 {
            s[i] += (s[i + 3] - s[i]) * u;
        }
        let outdoor = s[8] > front;
        let portrait = if tv {
            clamp(
                (width / 2. + 0.23) / ((fov * std::f64::consts::PI / 360.).tan() * aspect * radius),
                1.,
                2.44,
            )
        } else {
            clamp(1.22 / aspect, 1., 1.84)
        };
        let near = if tv {
            2.7
        } else if !outdoor {
            2.38
        } else if gate {
            4.5
        } else {
            6.8
        };
        let r = clamp(
            radius * s[2] * portrait,
            near,
            if outdoor { 17.2 } else { 9.25 },
        );
        let x = s[6] + s[0].sin() * r;
        let z = s[8] + s[0].cos() * r;
        s[3] = if outdoor { x } else { clamp(x, -14.04, 14.04) };
        s[4] = clamp(
            s[7] + s[1].tan() * r,
            0.85,
            if outdoor { 11.4 } else { 5.39 },
        );
        s[5] = if outdoor {
            clamp(z, 18.4, 30.1)
        } else {
            clamp(z, back + 0.6, front - 0.5)
        };
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn push_cart(n: usize, gap: f64, blocked: f64, aisle_free: bool) -> f64 {
    IO.with_borrow(|s| {
        let (x, z, ox, oz) = (s[0], s[1], s[2], s[3]);
        if !aisle_free
            || s[4..4 + 2 * n]
                .chunks_exact(2)
                .any(|p| length(x - p[0], z - p[1]) < gap.min(length(ox - p[0], oz - p[1])) - 1e-7)
        {
            return -1.;
        }
        (blocked - length(x - ox, z - oz) * 2.).max(0.)
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn reconcile(expected: f64, actual: f64, damaged: f64) {
    IO.with_borrow_mut(|s| {
        let good = actual - damaged;
        let qty = expected.min(good);
        s[0] = qty;
        s[1] = (expected - actual).max(0.);
        s[2] = good - qty;
    })
}
