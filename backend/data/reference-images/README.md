# Reference Images

Download the official logos and save them here with these exact filenames:

| File           | Source                              |
|----------------|-------------------------------------|
| isi-mark.png   | https://bis.gov.in                  |
| hallmark.png   | https://bis.gov.in                  |
| fssai.png      | https://fssai.gov.in                |
| agmark.png     | https://agmarknet.gov.in            |
| woolmark.png   | https://www.woolmark.com            |

After downloading, run from the backend/ folder:

```bash
npm run seed
```

This fills marks.json with real hashes and CLIP embeddings.
First run downloads the CLIP model (~90MB) and takes ~2 minutes.
