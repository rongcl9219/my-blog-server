# SERVER

> A Express + TypeScript project (my-blog-server)

## Build Setup

``` bash
# install dependencies
npm install

# serve with hot reload at localhost:90
npm run start

# type-check and build for production to dist/
npm run build

# remove build output
npm run clean

# run tests
npm test
```

## Project Structure

- `app.ts` — Express app setup (CORS, auth middleware, routes, error handling)
- `bin/www.ts` — HTTP server entry (port from `PORT`, default `90`)
- `src/` — routes / controllers / services / models / db / utils
- `src/config.ts` — loads app and database config from the `config` directory sibling to the project root
- `public/` — static assets
- `table_sql.sql` — MySQL schema

## Notes

- Development runs TypeScript directly via `ts-node` + `nodemon`.
- `npm run build` compiles to `dist/` with `tsc` and copies `public/` and `package*.json` via gulp.
- App config (`config.js`) and database config (`dbConfig.js`) live in the sibling `../config` directory; set `CONFIG_DIR` to override the lookup path.
- Tests cover core utilities and public/auth API behavior without a database connection.
