# Current live frontend — development handover

- `npm ci && npm run dev:live` shows the exact compiled frontend files from the live VPS when the release was captured. The local `/api` and Socket.IO requests are forwarded to localhost:5000 (your own development backend). Keep the restricted SSH database tunnel running separately.
- `npm run dev` runs the editable React source with normal hot-module reloading. Four production-only source fixes were recovered in this commit, but full source-to-live equivalence is not yet established. Source edits are NOT reflected in the compiled `dev:live` preview.
- `npm run build:live` copies the same live snapshot to `dist` for reproducible frontend deployment. `npm run build` still builds the editable React source, which may differ.
- Do not run `npm run dev:live` and `npm run dev` on the same port simultaneously.
- Existing API responses, uploaded file contents, SMTP and Cloudinary services may differ between the copied development database and production. The live-release snapshot does not clone private uploads or production credentials.
- The included compiled assets are public web resources, not editable original source. Continue reconciling the editable source and testing each change against the snapshot.
- Never commit `.env`, production secrets, or real institutional records.
