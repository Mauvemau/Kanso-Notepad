# JMdict spelling and reading references

`public/dictionary/whole-word-readings.json` and the files in
`public/dictionary/vocabulary-readings/` are derived from JMdict,
copyright © Electronic Dictionary Research and Development Group (EDRDG).

Source: https://www.edrdg.org/pub/Nihongo/JMdict_e.gz
Project: https://www.edrdg.org/wiki/JMdict-EDICT_Dictionary_Project.html
Licence: Creative Commons Attribution-ShareAlike 4.0 International
https://creativecommons.org/licenses/by-sa/4.0/

Changes: retained spelling–reading relationships with their spelling restrictions,
including kana-only entries, and converted them to JSON shards. Definitions and
other dictionary fields are omitted. Recognition means only that JMdict lists
a pair; the data includes uncommon and historical readings, and absence is not
proof that a reading is incorrect.

The separate whole-word file retains only readings explicitly tagged gikun
(gikun or jukujikun). This is not a complete inventory of special readings.

The derived data is distributed under CC BY-SA 4.0. The full licence text
is in KANJIDIC-CC-BY-SA-4.0.txt. Source hash and generation timestamp are
included in each file. Regenerate both references with:

`node scripts/generate-whole-word-readings.cjs`

An optional argument can supply a local `JMdict_e.gz` file instead of downloading it.
