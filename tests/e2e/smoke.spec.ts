import { expect, test, type Page } from "@playwright/test";

async function viewAs(page: Page, email: string, landing = /\/me$/) {
  await page.goto("/login");
  await page.getByRole("listitem").filter({ hasText: email }).getByRole("button", { name: "View as" }).click();
  await expect(page).toHaveURL(landing);
}

async function noSideScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
}

const desktopOnly = (name: string) => test.skip(name !== "desktop", "the same on every screen size");

test("profile navigation and research entry work", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Faculty directory" })).toBeVisible();
  await page.getByRole("link", { name: "Dr. Asha Vinodini Menon" }).first().click();
  await expect(page.getByRole("heading", { name: "Dr. Asha Vinodini Menon" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Add", exact: true })).toHaveCount(0);
  await noSideScroll(page);

  await viewAs(page, "admin@sample.edu");
  await expect(page.getByRole("link", { name: "Manage site" })).toBeVisible();
  await page.goto("/people/asha-vinodini-menon#projects");
  await page.getByRole("link", { name: "Add", exact: true }).click();
  await expect(page).toHaveURL(/\/add\?classification=Project$/);
  await page.getByLabel("Type").fill("Sponsored");
  const title = `E2E project ${Date.now()}`;
  await page.getByLabel("Title").fill(title);
  await page.getByLabel("Start year").fill("2025");
  await page.getByRole("button", { name: "Add person" }).click();
  await page.getByPlaceholder("Name or college email").fill("asha.menon@sample.edu");
  await page.getByRole("button", { name: "Add person" }).click();
  await page.getByPlaceholder("Name or college email").last().fill("Unlinked co-author");
  await page.getByRole("button", { name: "Move up" }).last().click();
  await expect(page.getByPlaceholder("Name or college email").first()).toHaveValue("Unlinked co-author");
  await page.getByRole("button", { name: "Find" }).last().click();
  await expect(page.getByText(/Dr\. Asha Vinodini Menon/)).toBeVisible();
  await noSideScroll(page);
  await page.getByRole("button", { name: "Add person" }).click();
  const email = `e2e${Date.now()}@students.sample.edu`;
  await page.getByPlaceholder("Name or college email").last().fill(email);
  await page.getByRole("button", { name: "Find" }).last().click();
  const name = `E2E Student ${Date.now()}`;
  await page.getByLabel("Person name").fill(name);
  await page.getByLabel("Person type").selectOption("Student");
  await page.getByRole("button", { name: "Add and link person" }).click();
  await expect(page.getByText(new RegExp(name))).toBeVisible();
  await page.getByRole("button", { name: "Add research" }).click();
  await expect(page).toHaveURL(/\/research\//);
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expect(page.getByRole("link", { name: "Dr. Asha Vinodini Menon" })).toBeVisible();
  await expect(page.getByRole("link", { name })).toBeVisible();
});

test("a long title without spaces does not make pages scroll sideways", async ({ page }) => {
  await viewAs(page, "admin@sample.edu");
  await page.goto("/add?classification=Project");
  await page.getByLabel("Type").fill("Sponsored");
  const title = `Unbroken${"x".repeat(200)}${Date.now()}`;
  await page.getByLabel("Title").fill(title);
  await page.getByLabel("Start year").fill("2025");
  await page.getByRole("button", { name: "Add person" }).click();
  await page.getByPlaceholder("Name or college email").fill("asha.menon@sample.edu");
  await page.getByRole("button", { name: "Find" }).click();
  await expect(page.getByText(/Dr\. Asha Vinodini Menon/)).toBeVisible();
  await page.getByRole("button", { name: "Add research" }).click();
  await expect(page).toHaveURL(/\/research\//);
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await noSideScroll(page);
  await page.goto("/people/asha-vinodini-menon#projects");
  await expect(page.getByRole("link", { name: title })).toBeVisible();
  await noSideScroll(page);
});

test("a refused save keeps everything that was typed", async ({ page }, testInfo) => {
  desktopOnly(testInfo.project.name);
  await viewAs(page, "asha.menon@sample.edu");
  await page.getByLabel("Bio").fill("A new bio");
  await page.getByRole("button", { name: "+ Add link" }).click();
  await page.getByLabel("Address").last().fill("not a link");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "is not a web address" })).toBeVisible();
  await expect(page.getByLabel("Bio")).toHaveValue("A new bio");

  await page.goto("/add");
  await page.getByRole("button", { name: "Remove" }).click();
  await page.getByLabel("Type").fill("Journal Article");
  await page.getByLabel("Title").fill("Typed by hand");
  await page.getByLabel("Abstract / summary").fill("A long abstract");
  await page.getByLabel("Volume").fill("12");
  await page.getByRole("button", { name: "Add research" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Add at least one person" })).toBeVisible();
  await expect(page.getByLabel("Title")).toHaveValue("Typed by hand");
  await expect(page.getByLabel("Abstract / summary")).toHaveValue("A long abstract");

  // Unlinking someone keeps their name on the item as plain text.
  for (const who of ["asha.menon@sample.edu", "ravi.kumar@sample.edu"]) {
    await page.getByRole("button", { name: "Add person" }).click();
    await page.getByLabel("Name or college email").fill(who);
    await page.getByRole("button", { name: "Find" }).click();
    await expect(page.locator("form ol").getByText(who)).toBeVisible();
  }
  await page.getByRole("button", { name: "Unlink" }).last().click();
  await expect(page.getByLabel("Name or college email")).toHaveValue("Dr. Ravi Kumar");
  await page.getByRole("button", { name: "Add research" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Typed by hand" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "People (2)" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Dr. Ravi Kumar" })).toHaveCount(0);
  await expect(page.getByText("Volume", { exact: true })).toBeVisible();
  // She is the only one from the institute on it, so "Not mine" is not offered.
  await expect(page.getByRole("button", { name: "Not mine" })).toHaveCount(0);
  const item = page.url();
  await page.goto("/research/speech-recognition-for-malayalam-and-tamil");
  await expect(page.getByRole("button", { name: "Not mine" })).toBeVisible();
  await page.goto(item);

  // Unlinking yourself in the edit form warns, but does not stop the save.
  await page.getByRole("link", { name: "Edit", exact: true }).click();
  await page.getByRole("button", { name: "Unlink" }).click();
  await expect(page.getByText("You are not linked, so you can't edit this after saving.")).toBeVisible();
});

test("the add form starts with you, and warns when you remove yourself", async ({ page }, testInfo) => {
  await viewAs(page, "ravi.kumar@sample.edu");
  await page.goto("/add");
  const people = page.locator("form ol > li");
  await expect(people).toHaveCount(1);
  await expect(people.first()).toContainText("Dr. Ravi Kumar");
  await expect(page.getByText("You are added by default. If you remove yourself, you can't edit this later.")).toBeVisible();
  await people.first().getByRole("button", { name: "Remove" }).click();
  await expect(page.getByText("You are not linked, so you can't edit this after saving.")).toBeVisible();

  const title = `Handed over ${testInfo.project.name} ${Date.now()}`;
  await page.getByLabel("Type").fill("Journal Article");
  await page.getByLabel("Title").fill(title);
  await page.getByRole("button", { name: "Add person" }).click();
  await page.getByLabel("Name or college email").fill("asha.menon@sample.edu");
  await page.getByRole("button", { name: "Find" }).click();
  await expect(people.first()).toContainText("Dr. Asha Vinodini Menon");
  await page.getByRole("button", { name: "Add research" }).click();
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  await expect(page.getByRole("link", { name: "Dr. Asha Vinodini Menon" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Edit", exact: true })).toHaveCount(0);
});

test("sign-in emails stay hidden when only part of the admin page is asked for", async ({ page }, testInfo) => {
  desktopOnly(testInfo.project.name);
  await viewAs(page, "admin@sample.edu");
  await page.goto("/admin/import");
  const asked = page.waitForRequest((r) => new URL(r.url()).pathname === "/admin/people" && r.headers().rsc === "1"
    && !r.headers()["next-router-prefetch"] && !r.headers()["next-router-segment-prefetch"]);
  await page.getByRole("navigation", { name: "Site management" }).getByRole("link", { name: "People" }).click();
  const request = await asked;
  const headers = Object.fromEntries(Object.entries(request.headers()).filter(([name]) => /^(rsc|next-)/.test(name)));
  expect(await (await fetch(request.url(), { headers, redirect: "manual" })).text()).not.toContain("@sample.edu");
});

test("admins can rename a school where everyone has a department", async ({ page }, testInfo) => {
  desktopOnly(testInfo.project.name);
  await viewAs(page, "admin@sample.edu");
  await page.goto("/admin/people");
  const rename = async (from: string, to: string) => {
    await page.getByLabel(`New name for ${from}`, { exact: true }).fill(to);
    await page.getByLabel(`New name for ${from}`, { exact: true }).locator("xpath=..").getByRole("button", { name: "Rename school" }).click();
    await expect(page.getByLabel(`New name for ${to}`, { exact: true })).toBeVisible();
  };
  await rename("School of Physical Sciences", "School of Physical and Earth Sciences");
  await rename("School of Physical and Earth Sciences", "School of Physical Sciences");
});

test("made-up addresses are not errors", async ({ page }, testInfo) => {
  desktopOnly(testInfo.project.name);
  await viewAs(page, "admin@sample.edu");
  for (const [path, status] of [
    ["/search?q=%00", 200], ["/publications?page=1e300", 200], ["/people/%00", 404], ["/admin/people/99999999999", 404], ["/admin/log?page=1e300", 200],
  ] as const) expect((await page.request.get(path)).status(), path).toBe(status);
});

test("pages opened by tapping links can be read offline", async ({ page, context }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "this is for the installed phone app");
  await page.goto("/");
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await page.getByRole("link", { name: "Dr. Asha Vinodini Menon" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Dr. Asha Vinodini Menon" })).toBeVisible();
  await expect.poll(() => page.evaluate(async () => !!(await caches.match("/people/asha-vinodini-menon")))).toBe(true);
  await context.setOffline(true);
  await page.goto("/people/asha-vinodini-menon");
  await expect(page.getByRole("heading", { level: 1, name: "Dr. Asha Vinodini Menon" })).toBeVisible();
  await page.goto("/people/ravi-kumar");
  await expect(page.getByRole("heading", { name: "You are offline" })).toBeVisible();
});

test("admins can choose or add a school and centre separately", async ({ page }, testInfo) => {
  await viewAs(page, "admin@sample.edu");
  await page.getByRole("link", { name: "Manage site" }).click();

  const addPerson = page.getByRole("region", { name: "Add a person" });
  const place = addPerson.getByRole("group", { name: "School and department / centre" });
  await expect(place).toHaveAccessibleDescription(/use Add new in either dropdown and save the person/);
  const schoolPicker = place.getByRole("combobox", { name: "School", exact: true });
  const departmentPicker = place.getByRole("combobox", { name: "Department / centre", exact: true });
  const centre = `E2E Centre ${testInfo.project.name}`;
  const school = `E2E School ${testInfo.project.name}`;
  const name = `E2E Faculty ${testInfo.project.name}`;
  await addPerson.getByLabel("Full name").fill(name);
  await schoolPicker.selectOption({ label: "School of Computing" });
  await departmentPicker.selectOption({ label: "Centre for Cybersecurity" });
  await schoolPicker.selectOption({ label: "No school" });
  await expect(departmentPicker.locator("option:checked")).toHaveText("No department or centre");
  await departmentPicker.selectOption({ label: "Centre for Sustainable Futures" });
  await schoolPicker.selectOption({ label: "Add new school" });
  await place.getByLabel("New school name").fill(school);
  await departmentPicker.selectOption({ label: "Add new department or centre" });
  await place.getByLabel("New department or centre name").fill(centre);
  await addPerson.getByRole("button", { name: "Add person" }).click();
  await expect(page.getByRole("heading", { name: "Edit person" })).toBeVisible();
  await noSideScroll(page);
  await expect(page.getByRole("combobox", { name: "School", exact: true }).locator("option:checked")).toHaveText(school);
  await expect(page.getByRole("combobox", { name: "Department / centre", exact: true }).locator("option:checked")).toHaveText(centre);

  await page.getByRole("link", { name: "Manage site" }).click();
  const filters = page.getByRole("form", { name: "Filter people" });
  await filters.getByRole("combobox", { name: "School", exact: true }).selectOption({ label: school });
  await filters.getByRole("combobox", { name: "Department / centre", exact: true }).selectOption({ label: centre });
  await filters.getByRole("button", { name: "Apply filters" }).click();
  await expect(page.getByRole("table").getByRole("link", { name, exact: true })).toBeVisible();
  await expect(page.getByRole("table").getByRole("row")).toHaveCount(2);

  const secondPage = new URL(page.url());
  secondPage.searchParams.set("page", "2");
  await page.goto(secondPage.href);
  await expect(page.getByText("No people match.")).toBeVisible();
  await page.getByRole("navigation", { name: "Pages" }).getByRole("link", { name: "Previous" }).click();
  await expect(page.getByRole("table").getByRole("link", { name, exact: true })).toBeVisible();
  await expect(page.getByRole("table").getByRole("row")).toHaveCount(2);
});

test("directory filters distinguish departments with the same name", async ({ page }) => {
  await page.goto("/");
  const filters = page.getByRole("form", { name: "Filter faculty" });
  const school = filters.getByRole("combobox", { name: "School", exact: true });
  const department = filters.getByRole("combobox", { name: "Department / centre", exact: true });
  await school.selectOption({ label: "School of Computing" });
  await expect(department.getByRole("option", { name: "Mechanical Engineering" })).toHaveCount(0);
  await department.selectOption({ label: "Artificial Intelligence" });
  await filters.getByRole("button", { name: "Apply filters" }).click();
  await expect(page.getByRole("link", { name: "Dr. Anita George" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Dr. Fathima Rahman" })).toHaveCount(0);
  await school.selectOption({ label: "School of Engineering" });
  await expect(department.locator("option:checked")).toHaveText("Artificial Intelligence");
  await filters.getByRole("button", { name: "Apply filters" }).click();
  await expect(page.getByRole("link", { name: "Dr. Fathima Rahman" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Dr. Anita George" })).toHaveCount(0);
});

test("research can be filtered to an independent centre", async ({ page }) => {
  for (const [path, matching, excluded] of [
    ["publications", "Water Use in Kerala Agriculture: A Five-Year Survey", "Lightweight Cryptography for Smart Meters"],
    ["projects", "Coastal Climate Resilience Programme", "Secure Smart Metering for Kerala"],
  ]) {
    await page.goto(`/${path}`);
    const filters = page.getByRole("form", { name: `Filter ${path}` });
    await filters.getByRole("combobox", { name: "School", exact: true }).selectOption({ label: "No school" });
    const department = filters.getByRole("combobox", { name: "Department / centre", exact: true });
    await expect(department.getByRole("option", { name: "Centre for Cybersecurity" })).toHaveCount(0);
    await department.selectOption({ label: "Centre for Sustainable Futures" });
    await filters.getByRole("button", { name: "Apply filters" }).click();
    await expect(page).toHaveURL(/noSchool=1/);
    await expect(page.getByRole("link", { name: matching, exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: excluded, exact: true })).toHaveCount(0);
    await filters.getByRole("link", { name: "Clear filters" }).click();
    await expect(page.getByRole("link", { name: excluded, exact: true })).toBeVisible();
  }
});

test("admins delete a person and a research item from the pages", async ({ page }, testInfo) => {
  desktopOnly(testInfo.project.name);
  const stamp = Date.now();
  const email = `del${stamp}@sample.edu`;
  const name = `Delete Me ${stamp}`;
  await viewAs(page, "admin@sample.edu");
  await page.goto("/admin/people");
  const add = page.getByRole("region", { name: "Add a person" });
  await add.getByLabel("Full name").fill(name);
  await add.getByLabel("College email (optional)").fill(email);
  await add.getByRole("combobox", { name: "School", exact: true }).selectOption({ label: "School of Computing" });
  await add.getByRole("button", { name: "Add person" }).click();
  await expect(page.getByRole("heading", { name: "Edit person" })).toBeVisible();
  const personUrl = page.url();

  const addItem = async (title: string, people: string[]) => {
    await page.goto("/add");
    await page.getByLabel("Type").fill("Journal Article");
    await page.getByLabel("Title").fill(title);
    for (const who of people) {
      await page.getByRole("button", { name: "Add person" }).click();
      await page.getByPlaceholder("Name or college email").last().fill(who);
      await page.getByRole("button", { name: "Find" }).last().click();
      await expect(page.getByText(who)).toBeVisible();
    }
    await page.getByRole("button", { name: "Add research" }).click();
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    return page.url();
  };
  const own = await addItem(`Own paper ${stamp}`, [email]);
  const shared = await addItem(`Shared paper ${stamp}`, [email, "asha.menon@sample.edu"]);

  await page.goto(personUrl);
  let message = "";
  page.once("dialog", (d) => { message = d.message(); void d.accept(); });
  await page.getByRole("button", { name: "Delete page" }).click();
  await expect(page.getByText("The profile was deleted.")).toBeVisible();
  expect(message).toContain("1 publication or project with no one else from the institute will be deleted too");
  expect(message).toContain("On 1 publication or project shared with others, the name stays as plain text");

  expect((await page.goto(own))?.status()).toBe(404);
  await page.goto(shared);
  await expect(page.getByText(name)).toBeVisible();
  await expect(page.getByRole("link", { name })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Dr. Asha Vinodini Menon" })).toBeVisible();

  page.once("dialog", (d) => void d.accept());
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page).toHaveURL(/\/publications$/);
  expect((await page.goto(shared))?.status()).toBe(404);
});

test("setting someone to viewer takes them off the access list", async ({ page }, testInfo) => {
  desktopOnly(testInfo.project.name);
  await viewAs(page, "meera.nair@sample.edu");
  const row = (email: string) => page.getByRole("listitem").filter({ hasText: email });
  const email = `gone${Date.now()}@sample.edu`;
  await page.goto("/admin/access");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();
  await page.goto(`/admin/access?q=${email}`);
  await row(email).getByLabel(`Level of ${email}`).selectOption("viewer");
  await row(email).getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("No one matches.")).toBeVisible();
});

test("a viewer signs in, reads, and cannot edit", async ({ page }) => {
  await viewAs(page, "viewer@sample.edu", /\/account$/);
  await expect(page.getByText("You are signed in as a viewer and can't edit.")).toBeVisible();
  await expect(page.getByRole("row", { name: /Viewer/ })).toHaveAttribute("aria-current", "true");
  await expect(page.getByRole("row", { name: /Member/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "meera.nair@sample.edu" })).toBeVisible();
  await page.getByLabel("Account menu").click();
  await expect(page.getByText("Viewer", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Add research" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "My page" })).toHaveCount(0);
  await noSideScroll(page);

  await page.goto("/people/asha-vinodini-menon");
  await expect(page.getByRole("link", { name: "Edit profile" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Add", exact: true })).toHaveCount(0);
  for (const path of ["/admin/people", "/admin/access", "/add"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/account\?denied=1$/);
    await expect(page.getByText("Your level cannot open that page.")).toBeVisible();
  }
});

test("signing out closes the member pages", async ({ page }, testInfo) => {
  desktopOnly(testInfo.project.name);
  await viewAs(page, "asha.menon@sample.edu");
  await expect(page.getByText("You are signed in as a viewer")).toHaveCount(0);
  await page.getByLabel("Account menu").click();
  await expect(page.getByRole("link", { name: "Your access" })).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText("You are signed in as a viewer")).toHaveCount(0);
  await page.goto("/me");
  await expect(page).toHaveURL(/\/login/);
});

test("members can edit their own profile", async ({ page }) => {
  await viewAs(page, "asha.menon@sample.edu");
  await expect(page.getByRole("link", { name: "Manage site" })).toHaveCount(0);
  await page.getByLabel("Research interests").fill("Browser-tested research interest");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Profile saved." })).toBeVisible();
  await page.getByRole("link", { name: "View my public page" }).click();
  await expect(page).toHaveURL(/\/people\/asha-vinodini-menon$/);
  await expect(page.getByText("Browser-tested research interest")).toBeVisible();
});

test("header and footer Help links open the guide", async ({ page }) => {
  for (const area of ["banner", "contentinfo"] as const) {
    await page.goto("/");
    await page.getByRole(area).getByRole("link", { name: "Help", exact: true }).click();
    await expect(page).toHaveURL(/\/help$/);
    await expect(page.getByRole("heading", { level: 1, name: "Help" })).toBeVisible();
    await expect(page.getByRole("table", { name: "Levels and permissions" })).toBeVisible();
  }
  await noSideScroll(page);
  const feedback = page.getByRole("region", { name: "Feedback and bug reports" });
  await expect(feedback.getByRole("link", { name: "LinkedIn" })).toHaveAttribute("href", "https://www.linkedin.com/in/dharaneishvc");
  await expect(feedback.getByRole("link", { name: "GitHub" })).toHaveAttribute("href", "https://github.com/dharaneishvc");
});
