# Khanan

Ask a question about mining in India and read the exact words of the law, with the section to cite.

**Live demo:** https://arpan7125.github.io/khanan/

![An answer about illegal mining, with the matching block lit in the 3D pit](docs/screenshot.png)

It holds every section and schedule of two laws, 218 in all:

- **Mines and Minerals (Development and Regulation) Act, 1957**, as amended up to 20 November 2025 ([official PDF, Indian Bureau of Mines](https://ibm.gov.in/writereaddata/files/177132272469943d64d720dMMDR_Act_1957_as_amended_upto_20.11.2025.pdf)): who may mine, leases, royalty, auctions, illegal mining.
- **Occupational Safety, Health and Working Conditions Code, 2020** ([official PDF, Ministry of Labour and Employment](https://www.labour.gov.in/static/uploads/2025/07/e0971b414d2951d58dd958ecec9c8c09.pdf)): safety, hours, leave, accidents. It replaced the Mines Act, 1952 on 21 November 2025.

**This is not legal advice.** Only the Gazette of India is authoritative. The rules, regulations and notifications made under these laws are not included.

## Where it comes from

The idea began as a team's mining-law chatbot that won the internal round of Smart India Hackathon in 2024. This is a new version, built from scratch in January 2027 with help from AI (Claude). It is not the code shown in 2024.

## How it works

1. `tools/extract.py` turns the two PDFs into `web/laws.json`. It stops if a section is missing, empty or out of order, or if a royalty has lost its rate. Three tables whose layout a program cannot read are typed by hand, and their words are checked against the page.
2. `web/search.js` ranks every sub-section against the question (BM25), with a list of everyday words and the words the laws use for them, and a hand-made index of common subjects.
3. The page shows the paragraphs that fit, their place such as `section 25(1)(a)`, and the page of the official PDF. When the question's words are not covered, it says so.

No AI model writes the answers, so it cannot invent law. It **can** pick the wrong section. Everything runs in the browser: there is no server, and questions are not sent anywhere.

The 3D pit is drawn on a plain canvas: each block is one section, its height follows the section's length, and the sections found light up. Everything in it can also be reached from the "Read the laws" list.

## Run it

Needs [Node.js](https://nodejs.org) 20 or newer. There is nothing to install.

```
npm start     # http://localhost:4177
npm test
```

To rebuild the law data, download both PDFs and run `python -I tools/extract.py mmdr.pdf osh.pdf` (needs PyMuPDF).

## Limits

- English questions only.
- It can be wrong. On 60 new questions written by an independent checker (an AI agent that had not seen the search code), the right section came first for 37 of the 46 the laws answer, and 4 of the 14 they do not answer got a confident answer. The misses were then fixed, so expect about eight in ten on new questions. `npm test` prints the figures for the older question lists, which are higher because the search was tuned on them.
- The Acts' opening titles and the footnotes of the official copies are not included. One remark in square brackets, at coal in the royalty table, is Khanan's own.
- Fixed editions: changes after the dates above are not in it.
- It finds passages; it does not reason about a case.
