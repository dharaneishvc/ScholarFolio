import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Title } from "@/components/ui";

export const metadata: Metadata = { title: "Help", description: "A short guide for first-time users: what you can do, levels, and how to add your research." };

const sections = [
  { id: "about", label: "What this site is" },
  { id: "everyone", label: "For everyone" },
  { id: "levels", label: "Levels and permissions" },
  { id: "how-to", label: "How to" },
  { id: "faq", label: "Questions and tips" },
  { id: "feedback", label: "Feedback and bug reports" },
];

function Section({ id, children }: { id: string; children: ReactNode }) {
  const label = sections.find((s) => s.id === id)!.label;
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="card scroll-mt-24">
      <h2 id={`${id}-h`} className="mb-3 text-xl font-semibold">{label}</h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function Steps({ title, id, children }: { title: string; id: string; children: ReactNode }) {
  return (
    <div id={id} className="scroll-mt-24">
      <h3 className="mb-1 font-semibold">{title}</h3>
      {children}
    </div>
  );
}

const list = "list-disc space-y-1 pl-5";

export default function HelpPage() {
  return <>
    <Title sub="A short guide for first-time users.">Help</Title>
    <nav aria-label="On this page" className="card mb-5">
      <h2 className="mb-2 font-semibold">On this page</h2>
      <ol className="list-decimal space-y-1 pl-5">
        {sections.map((s) => <li key={s.id}><a href={`#${s.id}`}>{s.label}</a></li>)}
      </ol>
    </nav>
    <div className="space-y-5">
      <Section id="about">
        <p>This site shows the institute&apos;s faculty, scholars and students, with their publications and projects.</p>
        <p>Each publication or project is added once. It then shows on the page of every linked person from the institute, in the right tab.</p>
      </Section>

      <Section id="everyone">
        <p>You don&apos;t need to sign in to read anything.</p>
        <ul className={list}>
          <li><b>People.</b> The <Link href="/">home page</Link> lists faculty by school, then department or centre. Filter by <b>School</b> and <b>Department / centre</b>. Scholars and students have pages too; find them with search or from a publication or project.</li>
          <li><b>Profile pages.</b> Photo, designation, qualification, links, bio and other info, then two tabs: <b>Publications</b> and <b>Projects</b>, each filterable by type. <b>Works with</b> lists their co-workers.</li>
          <li><b>Research pages.</b> Title, type, year, venue or funder, DOI, the people in order with their roles, and the abstract. Publications also have IEEE, APA and BibTeX citations to copy.</li>
          <li><b>Clickable authors.</b> People from the institute are links to their page. People from outside are plain text.</li>
          <li><b>Lists.</b> <Link href="/publications">Publications</Link> and <Link href="/projects">Projects</Link> can be filtered by year, type, school and department.</li>
          <li><b>Search.</b> The box at the top finds people, titles, DOIs and research interests.</li>
          <li><b>Statistics.</b> <Link href="/stats">Counts</Link> by year, type, school and department, with CSV downloads.</li>
          <li><b>Phone and offline.</b> Use <b>Install as an app</b> at the bottom of the page when it shows, or on iPhone tap Share, then <b>Add to Home Screen</b>. Pages you opened before can be read offline. Signing out clears them.</li>
        </ul>
      </Section>

      <Section id="levels">
        <div className="table-wrap">
          <table className="table">
            <caption className="sr-only">Levels and permissions</caption>
            <thead><tr><th>Level</th><th>Who</th><th>What they can do</th></tr></thead>
            <tbody>
              <tr>
                <td className="font-medium">Viewer</td>
                <td>Anyone not on the Access list, signed in or not.</td>
                <td>Read all public pages. A signed-in viewer also sees a notice bar at the top.</td>
              </tr>
              <tr>
                <td className="font-medium">Member</td>
                <td>People an admin gave access to. Anyone an admin adds with a college email starts as a member.</td>
                <td>
                  <ul className={list}>
                    <li>Edit their own page: photo, qualification, public email, bio, interests, links and other info.</li>
                    <li>Add publications and projects. You are added as the first person by default. If you remove yourself, you can&apos;t edit it after saving.</li>
                    <li>Edit or delete publications and projects they are linked on.</li>
                    <li>Add a missing scholar or student while adding research.</li>
                    <li>Click <b>Not mine</b> on an item they were linked to by mistake.</li>
                  </ul>
                </td>
              </tr>
              <tr>
                <td className="font-medium">Admin</td>
                <td>People set to Admin on the Access page.</td>
                <td>
                  <ul className={list}>
                    <li>Everything a member can do, on every page and item.</li>
                    <li><b>People:</b> add anyone, including faculty, and change name, type, designation, school, department and college email.</li>
                    <li><b>Places:</b> rename a school, or rename a department or centre or move it to another school, for everyone in it.</li>
                    <li><b>Access:</b> make someone a member or admin, or set them to Viewer to remove access. The last admin can&apos;t be lowered.</li>
                    <li><b>Former people:</b> tick <b>Former</b> when someone leaves. Their page and research stay; their access is removed. Untick it to give member access again.</li>
                    <li><b>Delete a page:</b> items with no one else from the institute are deleted too. On shared items the name stays as plain text. Mark them Former instead to keep everything.</li>
                    <li><b>Import / export</b> CSV files, and the <b>Change log</b> of who changed what, with before and after.</li>
                  </ul>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p><b>Need more access?</b> Ask an admin. When you are signed in, <Link href="/account">Your access</Link> (in the account menu) shows your level and lists the admins. Viewers also see a notice bar with this link.</p>
      </Section>

      <Section id="how-to">
        <Steps id="sign-in" title="Sign in">
          <p>Click <b>Sign in</b> at the top, then <b>Sign in with college account</b>. Anyone with a college account can sign in; you can edit only if an admin gave you access. To sign out, open the account menu (your name, top right).</p>
        </Steps>
        <Steps id="edit-my-page" title="Edit my page">
          <p>Click <b>My page</b> (<Link href="/me">/me</Link>), change what you need and click <b>Save profile</b>. Use <b>View my public page</b> to see it. Name, type, designation, school, department and college email are set by an admin. Photos are resized to 400 × 400 pixels. Links must be web addresses; <code>https://</code> is added if missing. Bio and other info can use Markdown.</p>
        </Steps>
        <Steps id="add-publication" title="Add a publication">
          <ol className="list-decimal space-y-1 pl-5">
            <li>Click <b>Add research</b> at the top, or <b>Add</b> on a tab of your profile.</li>
            <li><b>By DOI:</b> type the DOI and click <b>Fill from DOI</b>. Title, type, year, venue, authors and more are filled in from Crossref. Check them. The abstract is often missing.</li>
            <li><b>By hand:</b> fill in the type, title and year, and anything else you have. Use this if the DOI lookup fails.</li>
            <li>Link the people (below), then click <b>Add research</b>.</li>
          </ol>
        </Steps>
        <Steps id="co-authors" title="Add co-authors">
          <ul className={list}>
            <li>Click <b>Add person</b>, type a college email or a name, click <b>Find</b> and pick the right person. It then shows on their page.</li>
            <li><b>From outside:</b> type their name and leave it unlinked. It stays plain text. An outside email is not accepted.</li>
            <li><b>A scholar or student who is missing:</b> type their college email and click <b>Find</b>. Fill in name, type, school and department, then <b>Add and link person</b>.</li>
            <li><b>Faculty who are missing</b> are added by an admin. Until then, type the name.</li>
            <li>Use ↑ ↓ to set the order. A role is optional. <b>Printed as</b> keeps the name as it appears in the paper.</li>
            <li>At least one person from the institute must be linked.</li>
          </ul>
        </Steps>
        <Steps id="duplicates" title="If it is already here">
          <ul className={list}>
            <li><b>Same DOI:</b> it can&apos;t be saved again. It shows the address of the existing one. If an author is missing from it, ask someone on it (or an admin) to add them.</li>
            <li><b>Same title:</b> you get a warning with a link, but it can still be saved, as a conference and a journal version may share a title. If it is the same one, delete one.</li>
          </ul>
        </Steps>
        <Steps id="projects" title="Add a project">
          <p>Same form: choose <b>Project</b> as the classification. Fill in the start year, the end year (blank if ongoing) and who funded it. Roles include Principal Investigator and Co-Investigator. Changing the classification clears fields that don&apos;t apply.</p>
        </Steps>
        <Steps id="edit-delete" title="Edit or delete research">
          <p>Open the item and click <b>Edit</b> or <b>Delete</b>. You see these only if you are linked on it, or are an admin.</p>
        </Steps>
        <Steps id="not-mine" title="“Not mine”">
          <p>If you were linked to an item by mistake, open it and click <b>Not mine</b>. It leaves your page; your name stays on the item as plain text. The button is hidden if you are the only person from the institute on it. Then edit it to link the right person, or delete it.</p>
        </Steps>
      </Section>

      <Section id="faq">
        <ul className={list}>
          <li><b>Why can&apos;t I edit?</b> You may be a viewer, or not linked on that item. Check <Link href="/account">Your access</Link>.</li>
          <li><b>I added an item but it isn&apos;t on my page.</b> Only linked people see it on their page. Edit it and pick yourself.</li>
          <li><b>When do changes show?</b> At once. There is no approval step.</li>
          <li><b>Who is on the home page?</b> Current faculty only. Scholars, students and former faculty are found by search.</li>
          <li><b>My save was refused.</b> The form says why and keeps what you typed. If someone else changed it meanwhile, copy your changes, reload and try again.</li>
          <li><b>My name or college email changed, or I left.</b> Ask an admin. Your page and research stay.</li>
        </ul>
      </Section>

      <Section id="feedback">
        <p><b>Content, access or account questions</b>, such as a wrong profile or research item, or needing a higher level: contact your site admin. Signed in? <Link href="/account">Your access</Link> lists the admins.</p>
        <p>
          <b>Bugs in the app or ideas for new features:</b> contact the developer, Dharaneish V C:{" "}
          <a href="https://www.linkedin.com/in/dharaneishvc" target="_blank" rel="noopener noreferrer">LinkedIn</a> ·{" "}
          <a href="https://github.com/dharaneishvc" target="_blank" rel="noopener noreferrer">GitHub</a>
        </p>
        <p>In a bug report, include the page link, what you did, what you expected, what happened, and a screenshot if possible.</p>
      </Section>
    </div>
  </>;
}
