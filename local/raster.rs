//! Perspective-correct fallback for browsers without a working WebGL2 context.
//! One reusable upload buffer per frame, one copy of each visible texture.
//! Triangles are clipped against the eye plane before the perspective divide.
use super::{IO, RefCell};
type Pixel = [u8; 4];
type Vertex = [f32; 8];
const NEAR: f32 = 0.095;
#[derive(Default)]
struct Texture {
    w: usize,
    h: usize,
    pixels: Vec<Pixel>,
}
#[derive(Default)]
struct Target {
    width: usize,
    height: usize,
    depth: Vec<f32>,
    pixels: Vec<Pixel>,
}
#[derive(Default)]
struct Renderer {
    target: Target,
    background: Target,
    images: Vec<Texture>,
    raw: Vec<Vertex>,
    indices: Vec<u32>,
    screen: Vec<Vertex>,
}
thread_local! {static RASTER:RefCell<Renderer>=RefCell::new(Renderer::default());}
#[unsafe(no_mangle)]
pub extern "C" fn surface(w: usize, h: usize, reuse: bool) -> *mut Pixel {
    RASTER.with_borrow_mut(|r| {
        let t = &mut r.target;
        t.width = w;
        t.height = h;
        t.pixels.resize(w * h, [0; 4]);
        t.depth.resize(w * h, 0.);
        if reuse && r.background.width == w && r.background.height == h {
            t.pixels.copy_from_slice(&r.background.pixels);
            t.depth.copy_from_slice(&r.background.depth);
        } else {
            t.pixels.fill([0; 4]);
            t.depth.fill(0.);
        }
        t.pixels.as_mut_ptr()
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn save_background() {
    RASTER.with_borrow_mut(|r| {
        let t = &r.target;
        let bg = &mut r.background;
        bg.width = t.width;
        bg.height = t.height;
        bg.depth.clone_from(&t.depth);
        bg.pixels.clone_from(&t.pixels);
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn texture(id: usize, w: usize, h: usize) -> *mut Pixel {
    RASTER.with_borrow_mut(|r| {
        if id >= r.images.len() {
            r.images.resize_with(id + 1, Texture::default);
        }
        let t = &mut r.images[id];
        t.w = w;
        t.h = h;
        t.pixels.resize(w * h, [0; 4]);
        t.pixels.as_mut_ptr()
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn free_surface() {
    RASTER.with_borrow_mut(|r| *r = Renderer::default());
}
#[unsafe(no_mangle)]
pub extern "C" fn geometry(n: usize, m: usize) -> *mut Vertex {
    RASTER.with_borrow_mut(|r| {
        if n > r.raw.len() {
            r.raw.resize(n, [0.; 8]);
            r.screen.resize(n, [0.; 8]);
        }
        if m > r.indices.len() {
            r.indices.resize(m, 0);
        }
        r.raw.as_mut_ptr()
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn elements() -> *mut u32 {
    RASTER.with_borrow_mut(|r| r.indices.as_mut_ptr())
}
#[inline]
fn byte(c: f32) -> u8 {
    (c + 0.5) as u8
}
#[inline]
fn rgb(r: f32, g: f32, b: f32) -> Pixel {
    [byte(r), byte(g), byte(b), 255]
}
impl Texture {
    #[inline(always)]
    fn shade(
        &self,
        u: f32,
        t: f32,
        light: [f32; 3],
        fast: bool,
        opacity: f32,
        prev: Pixel,
    ) -> Option<Pixel> {
        let w = self.w;
        let h = self.h;
        let u = (u * (w - 1) as f32).max(0.).min((w - 1) as f32);
        let t = (t * (h - 1) as f32).max(0.).min((h - 1) as f32);
        if fast {
            let c = self.pixels[((t + 0.5) as usize) * w + ((u + 0.5) as usize)];
            return Some(rgb(
                c[0] as f32 * light[0] / 255.,
                c[1] as f32 * light[1] / 255.,
                c[2] as f32 * light[2] / 255.,
            ));
        }
        let x = u as usize;
        let y = t as usize;
        let i = y * w + x;
        let k = i + usize::from(x + 1 < w);
        let row = if y + 1 < h { w } else { 0 };
        let a = self.pixels[i];
        let alpha = opacity * a[3] as f32 / 255.;
        if alpha <= 0. {
            return None;
        }
        let b = self.pixels[k];
        let c = self.pixels[i + row];
        let d = self.pixels[k + row];
        let fx = u - x as f32;
        let fy = t - y as f32;
        let channel = |j: usize| {
            let top = a[j] as f32 * (1. - fx) + b[j] as f32 * fx;
            let bottom = c[j] as f32 * (1. - fx) + d[j] as f32 * fx;
            ((1. - fy) * top + fy * bottom) * light[j] * (alpha / 255.)
                + prev[j] as f32 * (1. - alpha)
        };
        Some(rgb(channel(0), channel(1), channel(2)))
    }
}
struct Material<'a> {
    image: Option<&'a Texture>,
    fast: bool,
    opacity: f32,
}
impl Target {
    #[inline]
    fn project(&self, mut v: Vertex) -> Vertex {
        let q = 1. / v[2];
        v[0] = self.width as f32 * 0.5 * (1. + v[0] * q);
        v[1] = self.height as f32 * 0.5 * (1. - v[1] * q);
        v[2] = q;
        v[6] *= q;
        v[7] *= q;
        v
    }
    #[cold]
    fn clip(&mut self, points: [Vertex; 3], material: &Material) {
        let mut result = [[0.; 8]; 4];
        let mut n = 0;
        let mut prev = points[2];
        for cur in points {
            if (cur[2] < 0.) != (prev[2] < 0.) {
                let (mut a, mut b) = if cur[2] < 0. {
                    (cur, prev)
                } else {
                    (prev, cur)
                };
                a[2] += NEAR + 1e-6;
                b[2] = 1. / b[2];
                b[0] = (b[0] * 2. / self.width as f32 - 1.) * b[2];
                b[1] = (1. - b[1] * 2. / self.height as f32) * b[2];
                b[6] *= b[2];
                b[7] *= b[2];
                let t = (NEAR - a[2]) / (b[2] - a[2]);
                for i in 0..8 {
                    a[i] += (b[i] - a[i]) * t;
                }
                a[2] = NEAR;
                result[n] = self.project(a);
                n += 1;
            }
            if cur[2] >= 0. {
                result[n] = cur;
                n += 1;
            }
            prev = cur;
        }
        if n >= 3 {
            self.triangle(&result[0], &result[1], &result[2], material);
        }
        if n == 4 {
            self.triangle(&result[0], &result[2], &result[3], material);
        }
    }
    fn triangle(&mut self, a: &Vertex, b: &Vertex, c: &Vertex, m: &Material) {
        let (x, y) = (a[0], a[1]);
        let (dx, dy, ex, ey) = (b[0] - x, b[1] - y, c[0] - x, c[1] - y);
        let det = dx * ey - ex * dy;
        if det >= -0.0001 {
            return;
        }
        let (w, h) = (self.width, self.height);
        let top = (y.min(b[1]).min(c[1]) - 0.5).ceil() as usize;
        let bottom = ((y.max(b[1]).max(c[1]) + 0.5).floor() as usize).min(h);
        if top >= bottom {
            return;
        }
        let left = (x.min(b[0]).min(c[0]) - 0.5).ceil() as usize;
        let right = ((x.max(b[0]).max(c[0]) + 0.5).floor() as usize).min(w);
        if left >= right {
            return;
        }
        let (bx, by, cx, cy) = (ey / det, -ex / det, -dy / det, dx / det);
        let solid = m.image.is_none() && a[3..6] == b[3..6] && a[3..6] == c[3..6];
        let color = if solid { rgb(a[3], a[4], a[5]) } else { [0; 4] };
        for row in top..bottom {
            let sy = row as f32 + 0.5;
            let (mut l, mut r) = (left, right);
            if right - left > 15 {
                let (mut lo, mut hi) = (f32::INFINITY, f32::NEG_INFINITY);
                for (p, q) in [(a, b), (a, c), (b, c)] {
                    if (p[1] <= sy) != (q[1] <= sy) {
                        let f = p[0] + (q[0] - p[0]) * (sy - p[1]) / (q[1] - p[1]);
                        lo = lo.min(f);
                        hi = hi.max(f);
                    }
                }
                l = l.max((lo - 0.5001).ceil() as usize);
                r = r.min((hi + 0.5001).floor() as usize);
                if l >= r {
                    continue;
                }
            }
            let mut j = bx * (l as f32 + 0.5 - x) + by * (sy - y);
            let mut k = cx * (l as f32 + 0.5 - x) + cy * (sy - y);
            let span = row * w + l..row * w + r;
            for (depth, pixel) in self.depth[span.clone()]
                .iter_mut()
                .zip(&mut self.pixels[span])
            {
                let (u, v) = (j, k);
                j += bx;
                k += cx;
                if u < -0.00002 || v < -0.00002 || u + v > 1.00002 {
                    continue;
                }
                let sample = |i: usize| a[i] + (b[i] - a[i]) * u + (c[i] - a[i]) * v;
                let z = sample(2);
                if z <= *depth {
                    continue;
                }
                *pixel = if solid {
                    color
                } else if let Some(tex) = m.image {
                    let Some(col) = tex.shade(
                        sample(6) / z,
                        sample(7) / z,
                        [sample(3), sample(4), sample(5)],
                        m.fast,
                        m.opacity,
                        *pixel,
                    ) else {
                        continue;
                    };
                    col
                } else {
                    rgb(sample(3), sample(4), sample(5))
                };
                *depth = z;
            }
        }
    }
}
#[unsafe(no_mangle)]
pub extern "C" fn triangles(
    n: usize,
    m: usize,
    tex: usize,
    fast: bool,
    opacity: f32,
    jaw: f32,
    r: f32,
    g: f32,
    b: f32,
) {
    RASTER.with_borrow_mut(|raster| {
        IO.with_borrow(|buf| {
            let Renderer {
                target,
                background: _,
                images,
                screen,
                raw,
                indices,
            } = raster;
            let mut mvp = [0_f32; 16];
            for i in 0..16 {
                mvp[i] = buf[i] as f32;
            }
            let image = if tex == 0 {
                None
            } else {
                images.get(tex).filter(|t| t.w > 0 && t.h > 0)
            };
            let material = Material {
                image,
                fast,
                opacity,
            };
            let proj = &mut screen[..n];
            for (t, v) in raw[..n].iter().zip(proj.iter_mut()) {
                let x = t[0];
                let y = t[1] - jaw * (t[6] - 1.).max(0.);
                let z = t[2];
                let at = |i: usize| mvp[i] * x + mvp[4 + i] * y + mvp[8 + i] * z + mvp[12 + i];
                *v = [
                    at(0),
                    at(1),
                    at(3),
                    t[3] * r,
                    t[4] * g,
                    t[5] * b,
                    t[6],
                    t[7],
                ];
                if v[2] < NEAR {
                    v[2] -= NEAR + 1e-6;
                } else {
                    *v = target.project(*v);
                }
            }
            for face in indices[..m].chunks_exact(3) {
                let a = &proj[face[0] as usize];
                let b = &proj[face[1] as usize];
                let c = &proj[face[2] as usize];
                if a[2] < 0. || b[2] < 0. || c[2] < 0. {
                    if a[2] > 0. || b[2] > 0. || c[2] > 0. {
                        target.clip([*a, *b, *c], &material);
                    }
                } else {
                    target.triangle(a, b, c, &material);
                }
            }
        })
    });
}
