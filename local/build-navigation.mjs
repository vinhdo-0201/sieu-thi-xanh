// rustup target add wasm32-unknown-unknown
// No npm, Cargo dependencies or runtime bindings are needed.
import {execFileSync} from 'node:child_process';
import {chmodSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
execFileSync('rustc',[
  '--edition=2024','--crate-type=cdylib','--target=wasm32-unknown-unknown',
  '-Ctarget-feature=+bulk-memory,+nontrapping-fptoint','-Copt-level=3','-Clto=fat','-Cpanic=abort','-Cstrip=symbols',
  'local/navigation.rs','-o','public/ui/navigation3.wasm'
],{cwd:fileURLToPath(new URL('../',import.meta.url)),stdio:'inherit'});
chmodSync(new URL('../public/ui/navigation3.wasm',import.meta.url),0o644);
