import { readFile } from "node:fs/promises";

/** El mismo OpenSSL que descarga la web, ya compilado. */
export const binario = WebAssembly.compile(await readFile(new URL(import.meta.resolve("openssl-wasm/bin/openssl-3.5.10/openssl.wasm"))));
