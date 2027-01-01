# Institute details

Change these two files once when deploying to a college. Nothing about the institute is stored in the database.

| File | What |
|---|---|
| `institute.json` | `name` shown on every page, `shortName` under the phone app icon, `description` for search engines, `themeColor` for buttons and the phone app bar, `timeZone` for dates in the change log (such as `Asia/Kolkata`), `emailDomains`: the college's email domains, such as `["college.edu", "students.college.edu"]`; only these emails can be added as people or sign in without being on the access list, `sample` |
| `logo.svg` | Logo in the page header. The phone app icon is made from it, so keep it square. A PNG works too: put its file name in `logo` |

`sample: true` turns on the "view as" picker and lets `npm run db -- seed` load the invented sample data. **Set it to `false` for a real college.** The picker also stays off whenever SSO is set, so a real site never shows it.

The developer credit and profile links are in the [site footer](../src/app/layout.tsx), separate from institute branding.
