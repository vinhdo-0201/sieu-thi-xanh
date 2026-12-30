//! Apply the profile in head-joint space in a single pass for both levels of
//! detail. Vertex stride is 6 doubles (xyz and linear RGB). Topology, skin
//! weights, blink targets and UV coordinates are left intact.
use super::{IO, motion::unit};
fn bell(x: f64, w: f64) -> f64 {
    let v = x / w;
    (-v * v).exp()
}
#[unsafe(no_mangle)]
pub extern "C" fn sculpt(count: usize, flags: u32) {
    let local = flags & 1 != 0;
    let reference = flags & 2 != 0;
    let detail = flags & 4 != 0;
    let color = flags & 8 != 0;
    let bald = flags & 16 != 0;
    let cap = flags & 32 != 0;
    let spikes = flags & 64 != 0;
    let part = flags & 128 != 0;
    let captain = flags & 256 != 0;
    let woman = flags & 512 != 0;
    IO.with_borrow_mut(|buf| {
        let (p, coords) = buf.split_at_mut(20);
        let [
            jaw_width,
            cheek_width,
            nose_width,
            chin_drop,
            brow,
            mouth,
            jaw_angle,
            temple,
            smile,
            lip_lift,
            tip,
            base,
            bridge,
            malar,
            chin_width,
            lip_depth,
            stubble,
            ..,
        ] = *p
        else {
            return;
        };
        for v in coords[..count * 6].chunks_exact_mut(6) {
            let (x, y, z) = (v[0], v[1], v[2]);
            let u = x.abs();
            let (h, f) = if local { (y, z) } else { (y - 1.58, z - 0.029) };
            if !(-0.159..=0.15).contains(&h) {
                continue;
            }
            let jaw = unit((-0.012 - h) / 0.058) * unit((h + 0.159) / 0.054);
            let chin = jaw * unit((f - 0.016) / 0.078);
            let cheek = bell(h + 0.034, 0.033) * unit((u - 0.022) / 0.03);
            let nose =
                bell(h + 0.043, 0.02) * unit((0.033 - u) / 0.018) * unit((f - 0.068) / 0.031);
            let brow_mask = bell(h - 0.022, 0.016) * unit((f - 0.066) / 0.033);
            let mut width =
                1. + (jaw_width - 1.) * jaw + (cheek_width - 1.) * cheek + (nose_width - 1.) * nose;
            let mut dy = -chin_drop * chin;
            let mut dz = (jaw_width - 1.) * 0.045 * chin
                + (nose_width - 1.) * 0.031 * nose
                + brow * brow_mask;
            if reference {
                let front = unit((f - 0.034) / 0.05);
                let lips = front * bell(h + 0.078, 0.021) * bell(u, 0.045);
                let corner = front * bell(h + 0.079, 0.021) * bell(u - 0.026, 0.017);
                let ridge = bell(u, 0.014) * bell(h + 0.023, 0.03) * front;
                let mandible = bell(h + 0.092, 0.024) * unit((u - 0.024) / 0.025);
                let crown = unit((h - 0.024) / 0.105);
                let lower = front * bell(h + 0.115, 0.023);
                width +=
                    mouth * lips + jaw_angle * mandible + (temple - 1.) * bell(h - 0.05, 0.046);
                dy += corner * smile + lips * lip_lift + ridge * tip + lower * base;
                dz += bridge * ridge + 0.003 * lower + malar * cheek * front - 0.0025 * corner;
                if bald {
                    dy -= 0.007 * crown + 0.004 * crown * unit((u - 0.022) / 0.041);
                    width += 0.025 * crown;
                }
                let fold =
                    bell(u - 0.021 + (0.052 + h) * 0.47, 0.006) * bell(h + 0.066, 0.021) * front;
                let height = if spikes {
                    0.95
                } else if bald {
                    0.965
                } else if part {
                    0.943
                } else {
                    1.
                };
                dy += h * (height - 1.) * unit(-h / 0.04);
                dz += 0.0017 * bell(u - 0.041, 0.017) * cheek * front - 0.0015 * fold;
                if local {
                    width += 0.055 * unit((h + 0.012) / 0.052);
                    dy += 0.008 * unit((h - 0.04) / 0.065);
                    dz += 0.0025 * bell(h + 0.027, 0.033) * bell(u, 0.015) * front;
                }
                if detail {
                    let rim = front * bell(h + 0.109, 0.019);
                    width += chin_width * rim + 0.026 * cheek * front;
                    dz += 0.0037 * rim
                        + 0.002 * front * bell(h + 0.04, 0.013) * bell(u, 0.01)
                        + lip_depth * bell(h + 0.079, 0.013) * bell(u, 0.024) * front;
                    if local {
                        dy += 0.0028 * rim;
                    }
                }
                if color {
                    let socket = bell(u - 0.032, 0.022) * bell(h - 0.005, 0.012) * front;
                    let eyelid = bell(h - 0.009, 0.0035) * bell(u - 0.033, 0.019) * front;
                    let beard = bell(h + 0.102, 0.028) * front;
                    let cupid = bell(h + 0.078, 0.009) * bell(u, 0.033) * front;
                    let crease = bell(u - 0.032, 0.012) * bell(h + 0.065, 0.022) * front;
                    let warm = bell(u - 0.043, 0.023) * bell(h + 0.034, 0.017) * front;
                    let lift = crease * if detail { 0.047 } else { 0.095 };
                    let (mut r, mut g, mut b) = (
                        v[3] + lift + 0.04 * warm,
                        v[4] + lift - 0.014 * warm,
                        v[5] + lift - 0.023 * warm,
                    );
                    let depth = if captain {
                        0.19
                    } else if cap {
                        0.13
                    } else {
                        0.085
                    };
                    let tint =
                        1. - depth * socket - 0.092 * eyelid - 0.082 * fold - stubble * beard;
                    r *= tint;
                    g *= tint - 0.038 * cupid;
                    b *= tint - 0.022 * cupid;
                    if local {
                        let blush = 0.024 * warm + 0.06 * cupid;
                        g *= 1. - blush;
                        b *= 1. - 0.8 * blush;
                        r *= 1. + 0.013 * warm;
                    }
                    if detail {
                        let lid = front * bell(u - 0.031, 0.018) * bell(h + 0.011, 0.003);
                        let philtrum = front * bell(u, 0.005) * bell(h + 0.058, 0.007);
                        let hollow = front * bell(u - 0.012, 0.0045) * bell(h + 0.047, 0.0035);
                        let lip = front * bell(u, 0.031) * bell(h + 0.077, 0.006);
                        let light =
                            1.026 + 0.044 * warm - 0.12 * lid - 0.086 * philtrum - 0.19 * hollow;
                        r *= light - 0.051 * lip;
                        g *= light + 0.012 * warm;
                        b *= light + 0.018 * warm;
                        if cap {
                            let hair = front
                                * bell(h + 0.058 + 0.017 * (u / 0.035).powi(2), 0.005)
                                * unit((0.04 - u) / 0.013);
                            let soul = front * bell(h + 0.096, 0.008) * bell(u, 0.011);
                            r *= 1. - 0.32 * hair - 0.28 * soul;
                            g *= 1. - 0.33 * hair - 0.28 * soul;
                            b *= 1. - 0.29 * hair - 0.25 * soul;
                        }
                        if bald {
                            let marks = front
                                * (bell(x + 0.012, 0.0027) * bell(h - 0.041, 0.0024)
                                    + bell(x - 0.045, 0.0025) * bell(h - 0.044, 0.0032));
                            r *= 1. - 0.54 * marks;
                            g *= 1. - 0.62 * marks;
                            b *= 1. - 0.58 * marks;
                        }
                    }
                    if !bald && !cap && u < 0.083 {
                        let line = 0.078
                            - 0.063 * unit((u - 0.048) / 0.03)
                            - 0.097 * unit((0.064 - f) / 0.109);
                        let fade = unit((h - line + 0.016) / 0.033) * unit((h + 0.085) / 0.034);
                        let dye = if spikes { 0.79 } else { 0.923 };
                        r *= 1. - dye * fade;
                        g *= 1. - dye * fade;
                        b *= 1. - dye * 0.94 * fade;
                    }
                    v[3] = unit(r);
                    v[4] = unit(g);
                    v[5] = unit(b);
                }
            } else if woman && !local {
                let hairline = unit((h - 0.049) / 0.050) * unit((0.121 - f) / 0.038);
                dy -= 0.009 * hairline;
                dz -= 0.006 * hairline * unit(f / 0.078);
            }
            v[0] = x * width;
            v[1] = y + dy;
            v[2] = z + dz;
        }
    })
}
