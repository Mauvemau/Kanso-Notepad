Kanso Notepad vendors the following browser-compatible conversion components from
https://github.com/msonrm/hechima at commit
52bb2d1099478cc01a237250ca77672bccc2d7fe:

- `public/vendor/hechima/hechima.js` and `hechima-worker.js` (Hechima v0.25.0)
- `public/vendor/hechima-wasm/hechima-wasm.js` and `.wasm` (Hechima WASM v0.7.1)
- `public/vendor/hechima-wasm/mozc.data` (Mozc open-source dictionary)

Hechima's own code is MIT licensed. The bundled conversion engine and dictionary
have separate third-party notices, including BSD-3-Clause and NAIST license terms.
The complete upstream notices are included in `THIRD_PARTY_NOTICES.md`. We retain
the upstream `BUILD_INFO.txt` alongside the WASM files for build provenance.

The engine runs locally in a Web Worker. No typed text is sent to a network service.

Local modification: dictionary download progress in `hechima-worker.js` ignores
HTTP-compressed Content-Length values when counting decoded bytes, treats unknown
or exceeded totals as indeterminate, and reports completion after validating the
downloaded dictionary. Conversion and dictionary contents are unchanged.
