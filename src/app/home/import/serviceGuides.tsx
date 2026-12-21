import type { ReactNode } from "react";
import { Browser, ButtonPage, DropDrawing, MailDrawing, MenuPage, Row, Target, type GuideStep } from "./ExportGuide";
import styles from "./ExportGuide.module.css";

// Picture guides for the Garmin, Strava and Oura exports. The steps follow each
// service's own help pages as of December 2026. The drawings are simplified, so
// they only name the things the person has to find and click.

export type ServiceGuide = { title: string; steps: GuideStep[]; note: ReactNode };

const external = (href: string, text: string) => (
  <a href={href} target="_blank" rel="noreferrer">
    {text}
  </a>
);

const DRAWING_NOTE = "These are simplified drawings, not screenshots.";

export const garminGuide: ServiceGuide = {
  title: "Get your export from Garmin",
  steps: [
    {
      drawing: (
        <Browser label="Garmin's Data Management page, with Export Your Data highlighted" address="garmin.com/account">
          <text x="16" y="66" className={styles.pageTitle}>
            Data Management
          </text>
          <Row x={16} y={74} width={100} />
          <rect x="14" y="88" width="132" height="22" rx="5" className={styles.card} />
          <Row x={22} y={97} width={60} muted={false} />
          <rect x="14" y="116" width="132" height="22" rx="7" className={styles.highlight} />
          <text x="22" y="129.5" className={styles.menuActive}>
            Export Your Data
          </text>
          <rect x="9" y="111" width="142" height="32" rx="10" className={styles.ring} />
          <rect x="14" y="148" width="132" height="22" rx="5" className={styles.card} />
          <Row x={22} y={157} width={52} muted={false} />
        </Browser>
      ),
      title: "Open Data Management",
      body: (
        <>
          On a computer, go to {external("https://www.garmin.com/account/datamanagement/", "Garmin's Data Management page")} and
          sign in with the account your watch uses. Choose Export Your Data.
        </>
      ),
    },
    {
      drawing: (
        <ButtonPage
          label="The Export Your Data section, with the Request Data Export button highlighted"
          address="garmin.com/account"
          heading="Export Your Data"
          button="Request Data Export"
          buttonWidth={118}
        />
      ),
      title: "Request the export",
      body: "Click Request Data Export. If Garmin asks you to confirm your email address, do that and submit.",
    },
    {
      drawing: (
        <MailDrawing
          label="An email from Garmin with a link to download your data"
          from="Garmin"
          subject="Your data is ready"
          button="Download"
        />
      ),
      title: "Wait for Garmin's email",
      body: "Garmin emails you a download link, usually within a day or two, though big accounts can take longer. The zip can be several gigabytes.",
    },
    {
      drawing: <DropDrawing label="The Garmin zip file going into the drop area on this page" file="garmin.zip" />,
      title: "Drop it here",
      body: "Download the zip and drop it below as it is, or the folder you get when you open it.",
    },
  ],
  note: `${DRAWING_NOTE} Garmin sometimes renames things. If your page looks different, look for Export Your Data under Data Management.`,
};

export const stravaGuide: ServiceGuide = {
  title: "Get your archive from Strava",
  steps: [
    {
      drawing: (
        <Browser label="Strava's website with the menu under your name open and Settings highlighted" address="strava.com">
          <line x1="6" y1="64" x2="154" y2="64" className={styles.divider} />
          <Row x={14} y={54} width={30} muted={false} />
          <circle cx="118" cy="56" r="5" className={styles.avatar} />
          <path d="M128 55 l3 3 l3 -3" className={styles.chevron} />
          <rect x="84" y="68" width="62" height="66" rx="6" className={styles.menu} />
          <Row x={92} y={77} width={36} />
          <Row x={92} y={91} width={30} />
          <rect x="88" y="100" width="54" height="14" rx="4" className={styles.highlight} />
          <text x="94" y="109.5" className={styles.menuActive}>
            Settings
          </text>
          <rect x="83" y="95" width="64" height="24" rx="7" className={styles.ring} />
          <Row x={92} y={123} width={26} />
          <Row x={14} y={146} width={60} />
          <Row x={14} y={156} width={48} />
        </Browser>
      ),
      title: "Open Settings",
      body: (
        <>
          On a computer, sign in at {external("https://www.strava.com", "strava.com")}. Point to your name or picture at
          the top right and choose Settings.
        </>
      ),
    },
    {
      drawing: (
        <MenuPage
          label="Strava's settings with My Account picked, and Get Started highlighted under Download your account"
          address="strava.com/account"
          items={["My Profile", "My Account", "", ""]}
          active={1}
          heading="My Account"
        >
          <Row x={70} y={76} width={66} />
          <Row x={70} y={86} width={50} />
          <text x="70" y="108" className={styles.menuText}>
            Download your account
          </text>
          <Target cx={104} y={116} width={64} text="Get Started" />
        </MenuPage>
      ),
      title: "Go to My Account",
      body: "Pick My Account in the menu on the left. Under Download your account, click Get Started.",
    },
    {
      drawing: (
        <ButtonPage
          label="The download page, with the Request download button highlighted"
          address="strava.com/account"
          heading="Download your account"
          button="Request download"
          buttonWidth={112}
        />
      ),
      title: "Request the download",
      body: "Click Request download. Strava emails you a link, usually within a few hours.",
    },
    {
      drawing: <DropDrawing label="The Strava zip file going into the drop area on this page" file="strava.zip" />,
      title: "Drop it here",
      body: "Download the zip from the email and drop it below, or just the activities.csv inside it.",
    },
  ],
  note: `${DRAWING_NOTE} The archive can only be requested on Strava's website, not in the app.`,
};

export const ouraGuide: ServiceGuide = {
  title: "Get your export from Oura",
  steps: [
    {
      drawing: (
        <MenuPage
          label="Oura's Membership Hub with Export data highlighted in the menu"
          address="membership.ouraring.com"
          items={["", "", "Export data", ""]}
          active={2}
          heading="Membership Hub"
        />
      ),
      title: "Open Membership Hub",
      body: (
        <>
          In a browser, sign in at {external("https://membership.ouraring.com", "membership.ouraring.com")} and choose
          Export data. It works without an active membership.
        </>
      ),
    },
    {
      drawing: (
        <ButtonPage
          label="The Export data page, with the Request your data button highlighted"
          address="membership.ouraring.com"
          heading="Export data"
          button="Request your data"
          buttonWidth={112}
        />
      ),
      title: "Request your data",
      body: "Click Request your data.",
    },
    {
      drawing: (
        <MailDrawing label="An email from Oura saying your data is ready" from="Oura" subject="Your data is ready" button="Open" />
      ),
      title: "Wait for Oura's email",
      body: "Oura emails you when the export is ready. It can take up to 10 days.",
    },
    {
      drawing: <DropDrawing label="The Oura zip file going into the drop area on this page" file="oura.zip" />,
      title: "Download and drop it here",
      body: "Go back to Export data in Membership Hub, download the file, and drop the zip below, or the CSV files inside it.",
    },
  ],
  note: `${DRAWING_NOTE} If your Membership Hub looks different, look for Export data in its menu.`,
};
