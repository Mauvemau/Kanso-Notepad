# Third-Party Notices

Kanso-authored code is licensed under the repository-root [AGPL-3.0-only license](../LICENSE). The third-party components listed below retain their own licenses; they are not relicensed under AGPL. Full license texts and provenance files are kept alongside this notice.

## Hechima conversion library

- **Source:** [msonrm/hechima](https://github.com/msonrm/hechima), pinned commit `52bb2d1099478cc01a237250ca77672bccc2d7fe` (see [HECHIMA-PIN.md](HECHIMA-PIN.md)).
- **Bundled files:** `public/vendor/hechima/hechima.js`, `hechima-worker.js`, and `public/vendor/hechima-wasm/*`.
- **License:** MIT. The upstream license text is included in [HECHIMA-MIT-LICENSE.txt](HECHIMA-MIT-LICENSE.txt).

## React and React DOM

- **License:** MIT. See the bundled dependency license text in [REACT-MIT-LICENSE.txt](REACT-MIT-LICENSE.txt).

## Noto Sans JP

- The bundled font is licensed under the SIL Open Font License 1.1. See [Noto-Sans-JP-NOTICE.txt](Noto-Sans-JP-NOTICE.txt) and [OFL-1.1-Noto-Sans-JP.txt](OFL-1.1-Noto-Sans-JP.txt).

## GitHub mark (Primer Octicons)

- **Source:** [primer/octicons](https://github.com/primer/octicons), pinned commit `35b70b19ae02abf88ae6d91af1e523ac44b9d9eb`, `icons/mark-github-16.svg`.
- **Bundled file:** `assets/icons/github/mark-github.svg` (unmodified).
- **License:** Upstream license text is included in [OCTICONS-MIT-LICENSE.txt](OCTICONS-MIT-LICENSE.txt). GitHub logos are also subject to the [GitHub logo guidelines](https://github.com/logos); the mark identifies the repository button and is not Kanso branding.

## Google Material Symbols Rounded

- **Source:** [google/material-design-icons](https://github.com/google/material-design-icons), pinned commit [`10ecc14790612ca8fd164e3f4ffe9c16fc50d5b7`](https://github.com/google/material-design-icons/tree/10ecc14790612ca8fd164e3f4ffe9c16fc50d5b7).
- **Bundled files:** `assets/icons/material-symbols-rounded/*.svg` (toolbar, tab, footer, and browser-header icons, including New, Open, Save, Import, Export, Cut, Copy, Paste, Undo, Redo, Add, Close, Format List Numbered, Keyboard, Settings, Help, Smartphone, Bug Report, Search, Arrow Upward, Arrow Downward, Chevron Left, Chevron Right, Keyboard Double Arrow Left, Keyboard Double Arrow Right, Select All, Edit, and Delete).
- **License:** Apache License 2.0. The full license text is included in [MATERIAL-SYMBOLS-APACHE-2.0.txt](MATERIAL-SYMBOLS-APACHE-2.0.txt).
- Google requests attribution in an About screen as a courtesy but does not require it. These icon files remain Apache-2.0 licensed and are not relicensed under Kanso's AGPL license.

## Mozc（変換エンジン本体・wasm バイナリのコード部分）

- **Repository:** https://github.com/google/mozc
- **License:** BSD-3-Clause

```
Copyright 2010-2018, Google Inc.
All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are
met:

  * Redistributions of source code must retain the above copyright
    notice, this list of conditions and the following disclaimer.
  * Redistributions in binary form must reproduce the above
    copyright notice, this list of conditions and the following disclaimer
    in the documentation and/or other materials provided with the
    distribution.
  * Neither the name of Google Inc. nor the names of its
    contributors may be used to endorse or promote products derived from
    this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
"AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT
OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT
LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,
DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

## fcitx5-mozc（ビルドハーネス）

wasm ビルドは fcitx-contrib による fcitx5-mozc のビルド構成を利用しています。

- **Repository:** https://github.com/fcitx-contrib/fcitx5-mozc
- **License:** BSD-3-Clause — Copyright (c) 2024, Fcitx contributors
  （条項・免責は上記 BSD-3-Clause と同文）

## Mozc システム辞書（`mozc.data`）

辞書データは google/mozc の system 辞書（`src/data/dictionary*`）に由来します。
CC BY-SA の Mozc UT 拡張辞書は**同梱していません**。

- **License:** BSD-3-Clause（上記）+ NAIST License + Public Domain（沖縄辞書）

```
Files: src/data/dictionary*

Copyright 2000, 2001, 2002, 2003 Nara Institute of Science
and Technology.  All Rights Reserved.

Use, reproduction, and distribution of this software is permitted.
Any copy of this software, whether in its original form or modified,
must include both the above copyright notice and the following
paragraphs.

Nara Institute of Science and Technology (NAIST),
the copyright holders, disclaims all warranties with regard to this
software, including all implied warranties of merchantability and
fitness, in no event shall NAIST be liable for
any special, indirect or consequential damages or any damages
whatsoever resulting from loss of use, data or profits, whether in an
action of contract, negligence or other tortuous action, arising out
of or in connection with the use or performance of this software.

A large portion of the dictionary entries
originate from ICOT Free Software.  The following conditions for ICOT
Free Software applies to the current dictionary as well.

Each User may also freely distribute the Program, whether in its
original form or modified, to any third party or parties, PROVIDED
that the provisions of Section 3 ("NO WARRANTY") will ALWAYS appear
on, or be attached to, the Program, which is distributed substantially
in the same form as set out herein and that such intended
distribution, if actually made, will neither violate or otherwise
contravene any of the laws and regulations of the countries having
jurisdiction over the User or the intended distribution itself.

NO WARRANTY

The program was produced on an experimental basis in the course of the
research and development conducted during the project and is provided
to users as so produced on an experimental basis.  Accordingly, the
program is provided without any warranty whatsoever, whether express,
implied, statutory or otherwise.  The term "warranty" used herein
includes, but is not limited to, any warranty of the quality,
performance, merchantability and fitness for a particular purpose of
the program and the nonexistence of any infringement or violation of
any right of any third party.

Each user of the program will agree and understand, and be deemed to
have agreed and understood, that there is no warranty whatsoever for
the program and, accordingly, the entire risk arising from or
otherwise connected with the program is assumed by the user.

Therefore, neither ICOT, the copyright holder, or any other
organization that participated in or was otherwise related to the
development of the program and their respective officials, directors,
officers and other employees shall be held liable for any and all
damages, including, without limitation, general, special, incidental
and consequential damages, arising out of or otherwise in connection
with the use or inability to use the program or any product, material
or result produced or otherwise obtained by using the program,
regardless of whether they have been advised of, or otherwise had
knowledge of, the possibility of such damages at any time during the
project or thereafter.  Each user will be deemed to have agreed to the
foregoing by his or her commencement of use of the program.  The term
"use" as used herein includes, but is not limited to, the use,
modification, copying and distribution of the program and the
production of secondary products from the program.

In the case where the program, whether in its original form or
modified, was distributed or delivered to or received by a user from
any person, organization or entity other than ICOT, unless it makes or
grants independently of ICOT any specific warranty to the user in
writing, such person, organization or entity, will also be exempted
from and not be held liable to the user for any such damages as noted
above as far as the program is concerned.

---

Files: src/data/dictionary*

Public Domain Dataです。使用・変更・配布に関しては一切の制限をつけません。
商品などに組み込むことも自由に行なってください。すでにいくつかの辞書には沖縄辞書が採用されています。
勝手ながら、沖縄辞書に寄贈された辞書も in the Public Domain' 扱いとさせていただきます。
```

## JMdict spelling and reading references

`public/dictionary/whole-word-readings.json` and `public/dictionary/vocabulary-readings/*.json` contain transformed spelling and reading references from JMdict by the Electronic Dictionary Research and Development Group (EDRDG), licensed under CC BY-SA 4.0. See [JMDICT-NOTICE.md](JMDICT-NOTICE.md) for source, attribution and transformation details.
