//! Runtime for the 3D store. Shared across storefront and standalone builds.
//! Positions use metres, angles use radians and simulation time uses seconds.
//! plan3.js supplies both floor plans once. Only moving obstacles change per route.
use std::cell::RefCell;

#[derive(Clone, Copy, Default)]
struct Point {
    x: f64,
    z: f64,
}

#[derive(Clone, Copy, Default)]
struct Disk {
    c: Point,
    r: f64,
}

#[derive(Clone, Copy)]
struct Wall {
    c: Point,
    w: f64,
    h: f64,
    cos: f64,
    sin: f64,
}

impl Wall {
    fn local(self, p: Point) -> Point {
        let x = p.x - self.c.x;
        let z = p.z - self.c.z;
        Point {
            x: x * self.cos - z * self.sin,
            z: x * self.sin + z * self.cos,
        }
    }
}

fn sq(x: f64, z: f64) -> f64 {
    x * x + z * z
}
fn clamp(x: f64, l: f64, h: f64) -> f64 {
    x.max(l).min(h)
}
fn clips(x: f64, z: f64, v: Point, inv: f64, r: f64) -> bool {
    let t = clamp(-(x * v.x + z * v.z) * inv, 0., 1.);
    sq(x + t * v.x, z + t * v.z) < r * r
}
fn crosses(p: Point, v: Point, w: f64, h: f64) -> bool {
    let (mut lo, mut hi) = (0_f64, 1_f64);
    for (x, dx, r) in [(p.x, v.x, w), (p.z, v.z, h)] {
        if dx.abs() < 1e-10 {
            if x.abs() > r {
                return false;
            }
        } else {
            let a = (-r - x) / dx;
            let b = (r - x) / dx;
            lo = lo.max(a.min(b));
            hi = hi.min(a.max(b));
            if lo > hi {
                return false;
            }
        }
    }
    true
}

#[derive(Default)]
struct Floor {
    left: f64,
    right: f64,
    top: f64,
    bottom: f64,
    radius: f64,
    walls: [Vec<Wall>; 2],
    plants: Vec<Disk>,
    avoid: Vec<Disk>,
}
impl Floor {
    fn inside(&self, p: Point, pad: f64) -> bool {
        p.x >= self.left + pad
            && p.x <= self.right - pad
            && p.z >= self.top + pad
            && p.z <= self.bottom - pad
    }
    fn open(&self, p: Point, pad: f64, role: usize) -> bool {
        if !self.inside(p, pad) {
            return false;
        }
        let r = self.radius + pad;
        for &w in &self.walls[role] {
            if (p.x - w.c.x).abs().max((p.z - w.c.z).abs()) > w.w + w.h + r {
                continue;
            }
            let a = w.local(p);
            if sq((a.x.abs() - w.w).max(0.), (a.z.abs() - w.h).max(0.)) < r * r {
                return false;
            }
        }
        self.plants
            .iter()
            .all(|t| sq(p.x - t.c.x, p.z - t.c.z) >= (t.r + pad) * (t.r + pad))
    }
    // Clip the entire segment against rounded boxes, including their corner arcs.
    fn clear(&self, a: Point, b: Point, pad: f64, role: usize) -> bool {
        if !self.inside(b, pad) {
            return false;
        }
        let v = Point {
            x: b.x - a.x,
            z: b.z - a.z,
        };
        let len = sq(v.x, v.z);
        let inv = if len == 0. { 1. } else { 1. / len };
        for t in &self.avoid {
            if clips(a.x - t.c.x, a.z - t.c.z, v, inv, t.r) {
                return false;
            }
        }
        for t in &self.plants {
            if clips(a.x - t.c.x, a.z - t.c.z, v, inv, t.r + pad) {
                return false;
            }
        }
        let r = self.radius + pad;
        for &wall in &self.walls[role] {
            let (w, h) = (wall.w, wall.h);
            let p = wall.local(a);
            let d = Point {
                x: v.x * wall.cos - v.z * wall.sin,
                z: v.x * wall.sin + v.z * wall.cos,
            };
            if !crosses(p, d, w + r, h + r) {
                continue;
            }
            if crosses(p, d, w + r, h) || crosses(p, d, w, h + r) {
                return false;
            }
            for x in [-w, w] {
                for z in [-h, h] {
                    if clips(p.x - x, p.z - z, d, inv, r) {
                        return false;
                    }
                }
            }
        }
        true
    }
    fn slide(&self, mut p: Point, dx: f64, dz: f64, pad: f64, role: usize) -> Point {
        let n = (sq(dx, dz).sqrt() / 0.042).ceil().max(1.) as u32;
        let r = self.radius + pad;
        for _ in 0..n {
            let mut q = Point {
                x: p.x + dx / f64::from(n),
                z: p.z + dz / f64::from(n),
            };
            for _ in 0..3 {
                q.x = clamp(q.x, self.left + pad, self.right - pad);
                q.z = clamp(q.z, self.top + pad, self.bottom - pad);
                let mut hit = false;
                for &w in &self.walls[role] {
                    if (q.x - w.c.x).abs().max((q.z - w.c.z).abs()) > w.w + w.h + r {
                        continue;
                    }
                    let u = w.local(q);
                    let x = u.x - clamp(u.x, -w.w, w.w);
                    let z = u.z - clamp(u.z, -w.h, w.h);
                    let d = sq(x, z);
                    if d >= r * r || d == 0. {
                        continue;
                    }
                    let push = (r + 0.00001) / d.sqrt() - 1.;
                    q.x += (x * w.cos + z * w.sin) * push;
                    q.z += (z * w.cos - x * w.sin) * push;
                    hit = true;
                }
                for t in &self.plants {
                    let x = q.x - t.c.x;
                    let z = q.z - t.c.z;
                    let d = sq(x, z);
                    if d >= (t.r + pad) * (t.r + pad) || d == 0. {
                        continue;
                    }
                    let push = (t.r + pad + 0.00001) / d.sqrt() - 1.;
                    q.x += x * push;
                    q.z += z * push;
                    hit = true;
                }
                if !hit {
                    break;
                }
            }
            if self.open(q, pad, role) {
                p = q;
            }
        }
        p
    }
}

const STEP: f64 = 0.28;
const NEIGHBOURS: [(i32, i32); 8] = [
    (1, 0),
    (0, 1),
    (-1, 0),
    (0, -1),
    (1, 1),
    (-1, 1),
    (-1, -1),
    (1, -1),
];
#[derive(Clone, Copy)]
struct Node {
    i: i32,
    j: i32,
    cost: f64,
    rank: f64,
    parent: usize,
}
impl Node {
    fn point(self, a: Point) -> Point {
        Point {
            x: a.x + f64::from(self.i) * STEP,
            z: a.z + f64::from(self.j) * STEP,
        }
    }
}
// The heap contains indices into the current search. Keep the JS tie order
// and each original parent so an improved cell never mutates a previous path.
#[derive(Default)]
struct Search {
    heap: Vec<usize>,
    nodes: Vec<Node>,
    costs: Vec<f64>,
    path: Vec<Point>,
    result: Vec<Point>,
}
impl Search {
    fn push(&mut self, node: Node) {
        let id = self.nodes.len();
        self.nodes.push(node);
        let mut i = self.heap.len();
        self.heap.push(id);
        while i > 0 {
            let p = (i - 1) / 2;
            if self.nodes[self.heap[p]].rank <= node.rank {
                break;
            }
            self.heap[i] = self.heap[p];
            i = p;
        }
        self.heap[i] = id;
    }
    fn pop(&mut self) -> usize {
        let best = self.heap[0];
        let last = self.heap.pop().unwrap();
        if !self.heap.is_empty() {
            let mut i = 0;
            while 2 * i + 1 < self.heap.len() {
                let mut j = 2 * i + 1;
                if j + 1 < self.heap.len()
                    && self.nodes[self.heap[j + 1]].rank < self.nodes[self.heap[j]].rank
                {
                    j += 1;
                }
                if self.nodes[last].rank <= self.nodes[self.heap[j]].rank {
                    break;
                }
                self.heap[i] = self.heap[j];
                i = j;
            }
            self.heap[i] = last;
        }
        best
    }
    fn find(&mut self, f: &Floor, a: Point, b: Point, role: usize, pad: f64) -> i32 {
        self.result.clear();
        if !f.open(b, pad, role) {
            return 0;
        }
        if f.clear(a, b, pad, role) {
            self.result.push(b);
            return 1;
        }
        if !f.inside(a, 0.) {
            return -1;
        }
        let w = ((f.right - f.left) / STEP).ceil() as i32 + 3;
        let h = ((f.bottom - f.top) / STEP).ceil() as i32 + 3;
        let x0 = ((a.x - f.left) / STEP).floor() as i32 + 1;
        let z0 = ((a.z - f.top) / STEP).floor() as i32 + 1;
        let key = |i: i32, j: i32| ((i + x0) * h + j + z0) as usize;
        self.heap.clear();
        self.nodes.clear();
        self.costs.resize((w * h) as usize, f64::INFINITY);
        self.costs.fill(f64::INFINITY);
        self.costs[key(0, 0)] = 0.;
        self.push(Node {
            i: 0,
            j: 0,
            cost: 0.,
            rank: 0.,
            parent: usize::MAX,
        });
        let budget = if f.avoid.is_empty() {
            usize::MAX
        } else if pad > 0. {
            4300
        } else {
            360
        };
        for _ in 0..budget {
            if self.heap.is_empty() {
                break;
            }
            let id = self.pop();
            let node = self.nodes[id];
            if node.cost > self.costs[key(node.i, node.j)] {
                continue;
            }
            let p = node.point(a);
            if f.clear(p, b, pad, role) {
                self.path.clear();
                self.path.push(b);
                let mut parent = id;
                while parent != usize::MAX {
                    self.path.push(self.nodes[parent].point(a));
                    parent = self.nodes[parent].parent;
                }
                let mut t = self.path.len() - 1;
                while t > 0 {
                    let mut next = t - 1;
                    for extra in [0.075, 0.] {
                        if let Some(i) = (0..t - 1)
                            .find(|&i| f.clear(self.path[t], self.path[i], pad + extra, role))
                        {
                            next = i;
                            break;
                        }
                    }
                    self.result.push(self.path[next]);
                    t = next;
                }
                return self.result.len() as i32;
            }
            for (di, dj) in NEIGHBOURS {
                let (i, j) = (node.i + di, node.j + dj);
                let cost = node.cost
                    + if di != 0 && dj != 0 {
                        std::f64::consts::SQRT_2 * STEP
                    } else {
                        STEP
                    };
                let k = key(i, j);
                if self.costs[k] <= cost + 1e-8 {
                    continue;
                }
                let mut n = Node {
                    i,
                    j,
                    cost,
                    rank: cost,
                    parent: id,
                };
                let q = n.point(a);
                if !f.clear(p, q, pad, role) {
                    continue;
                }
                n.rank += sq(b.x - q.x, b.z - q.z).sqrt();
                self.costs[k] = cost;
                self.push(n);
            }
        }
        0
    }
}

#[derive(Default)]
struct Engine {
    floor: Floor,
    search: Search,
    position: Point,
    calls: u32,
}
thread_local! { static ENGINE:RefCell<Engine>=RefCell::new(Engine::default()); }
#[unsafe(no_mangle)]
pub extern "C" fn setup(left: f64, right: f64, top: f64, bottom: f64, radius: f64) {
    ENGINE.with_borrow_mut(|e| {
        e.floor = Floor {
            left,
            right,
            top,
            bottom,
            radius,
            ..Floor::default()
        }
    });
}
#[unsafe(no_mangle)]
pub extern "C" fn wall(role: usize, x: f64, z: f64, w: f64, h: f64, cos: f64, sin: f64) {
    ENGINE.with_borrow_mut(|e| {
        e.floor.walls[role].push(Wall {
            c: Point { x, z },
            w,
            h,
            cos,
            sin,
        })
    });
}
#[unsafe(no_mangle)]
pub extern "C" fn disk(moving: bool, x: f64, z: f64, r: f64) {
    ENGINE.with_borrow_mut(|e| {
        let list = if moving {
            &mut e.floor.avoid
        } else {
            &mut e.floor.plants
        };
        list.push(Disk {
            c: Point { x, z },
            r,
        });
    });
}
#[unsafe(no_mangle)]
pub extern "C" fn route(ax: f64, az: f64, bx: f64, bz: f64, role: usize, pad: f64) -> i32 {
    ENGINE.with_borrow_mut(|e| {
        e.calls = e.calls.wrapping_add(1);
        let n = e.search.find(
            &e.floor,
            Point { x: ax, z: az },
            Point { x: bx, z: bz },
            role,
            pad,
        );
        e.floor.avoid.clear();
        n
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn searches() -> u32 {
    ENGINE.with_borrow(|e| e.calls)
}
#[unsafe(no_mangle)]
pub extern "C" fn waypoint(i: usize, z: bool) -> f64 {
    ENGINE.with_borrow(|e| {
        if z {
            e.search.result[i].z
        } else {
            e.search.result[i].x
        }
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn slide(x: f64, z: f64, dx: f64, dz: f64, role: usize, pad: f64) -> f64 {
    ENGINE.with_borrow_mut(|e| {
        e.position = e.floor.slide(Point { x, z }, dx, dz, pad, role);
        e.position.x
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn position_z() -> f64 {
    ENGINE.with_borrow(|e| e.position.z)
}

// Wasm ABI 2. Callers borrow this scratch space for a single synchronous
// operation. No JS pointers are stored, and no application data is imported.
thread_local! {static IO:RefCell<Vec<f64>>=const {RefCell::new(Vec::new())};}
#[unsafe(no_mangle)]
pub extern "C" fn version() -> u32 {
    2
}
#[unsafe(no_mangle)]
pub extern "C" fn exchange(n: usize) -> *mut f64 {
    IO.with_borrow_mut(|v| {
        if v.len() < n {
            v.resize(n, 0.);
        }
        v.as_mut_ptr()
    })
}
mod controls;
mod frame;
mod gpu;
mod mesh;
mod motion;
mod portrait;
mod pose;
mod raster;
mod shop;
mod traffic;
mod visibility;
mod world;
