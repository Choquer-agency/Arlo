import type { Metadata } from "next";
import Link from "next/link";
import { ClientLayout } from "@/components/ClientLayout";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { CtaBanner } from "@/components/CtaBanner";
import { FAQ } from "@/components/FAQ";
import { AGENCY_NAME, SITE_URL } from "@/lib/siteConfig";
import { getAllConnectorSlugs, getConnectorBySlug } from "@/content/connectors";
import type { FAQItem } from "@/content/config";

const PAGE_TITLE = "Connect ARLO to Claude — MCP Integrations";
const PAGE_DESCRIPTION =
  "Every way to plug Claude into your agency's marketing accounts through ARLO's MCP connectors — Google Analytics 4, Search Console, Google Ads, YouTube, Business Profile, and PageSpeed Insights. Step-by-step setup and example prompts for each.";

export const metadata: Metadata = {
  title: `${PAGE_TITLE} | ${AGENCY_NAME}`,
  description: PAGE_DESCRIPTION,
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: `${SITE_URL}/connect`,
    siteName: AGENCY_NAME,
    type: "website",
  },
  alternates: { canonical: `${SITE_URL}/connect` },
};

const faqItems: FAQItem[] = [
  {
    question: "Do I need to connect each data source separately?",
    answer:
      "No. Google Analytics 4, Search Console, Google Ads, YouTube, Business Profile, and PageSpeed Insights all share a single Google OAuth grant inside ARLO. Connect once, then assign whichever properties, accounts, or sites each client needs.",
    category: "technical",
  },
  {
    question: "What is MCP?",
    answer:
      "MCP (Model Context Protocol) is the open standard Claude uses to call live tools. ARLO is an MCP server — once connected, Claude can query your marketing accounts directly and answer in plain language instead of you exporting a report or opening a dashboard.",
    category: "general",
  },
  {
    question: "What if the data source I need isn't connected yet?",
    answer:
      "This page only lists connectors we've actually shipped and documented. Everything else is in beta, confirmed for a future release, or open for waitlist votes — tell us which platform you're waiting on and we'll prioritize it.",
    category: "general",
  },
  {
    question: "Is ARLO actually free, or is this a bait-and-switch?",
    answer:
      "ARLO is free during early access — unlimited clients, sources, and team seats, no credit card. Paid tiers will exist once we're out of early access, but nothing you connect today gets cut off or held hostage.",
    category: "pricing",
  },
];

export default function ConnectHubPage() {
  const cards = getAllConnectorSlugs()
    .map((slug) => getConnectorBySlug(slug))
    .filter((p): p is NonNullable<typeof p> => p != null);

  const connectSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: "Connect ARLO to Claude",
        url: `${SITE_URL}/connect`,
        description: PAGE_DESCRIPTION,
        isPartOf: { "@type": "WebSite", name: AGENCY_NAME, url: SITE_URL },
        breadcrumb: {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
            { "@type": "ListItem", position: 2, name: "Connect", item: `${SITE_URL}/connect` },
          ],
        },
        mainEntity: {
          "@type": "ItemList",
          itemListElement: cards.map((c, i) => ({
            "@type": "ListItem",
            position: i + 1,
            url: `${SITE_URL}/connect/${c.slug}`,
          })),
        },
      },
    ],
  };

  return (
    <ClientLayout>
      <Nav />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(connectSchema) }}
      />

      <main className="pt-32 pb-20">
        <div className="u-container max-w-4xl">
          {/* Breadcrumb */}
          <nav className="mb-8">
            <ol className="flex items-center gap-2 font-mono text-xs text-dark opacity-40">
              <li><Link href="/" className="hover:text-brand transition-colors">Home</Link></li>
              <li>/</li>
              <li className="opacity-60">Connect</li>
            </ol>
          </nav>

          {/* Header */}
          <header className="mb-16">
            <span className="font-mono text-xs uppercase tracking-wider text-brand">MCP Integrations</span>
            <h1 className="font-sans font-medium text-fluid-h2 leading-[1.1] text-dark mt-4 mb-6">
              Connect ARLO to Claude.
            </h1>
            <p className="font-sans text-fluid-main text-dark opacity-70 leading-relaxed max-w-2xl">
              One MCP server, six live data sources. Connect once with Google OAuth, then ask Claude
              about any client&rsquo;s GA4, Search Console, Google Ads, YouTube, Business Profile, or
              Core Web Vitals data — no dashboard, no export, no warehouse.
            </p>
          </header>
        </div>

        {/* Connector grid */}
        <div className="u-container max-w-5xl mb-16">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {cards.map((c) => (
              <Link
                key={c.slug}
                href={`/connect/${c.slug}`}
                className="p-6 rounded-md border border-dark-faded flex flex-col gap-3 hover:-translate-y-0.5 transition-transform"
              >
                <span
                  className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-mono"
                  style={{ backgroundColor: c.color, color: "#fff" }}
                >
                  {c.sourceShortName.charAt(0)}
                </span>
                <h2 className="font-sans font-medium text-fluid-h6 text-dark">{c.sourceName}</h2>
                <p className="font-sans text-sm text-dark opacity-70 leading-relaxed">
                  {c.sections.why.heading}
                </p>
                <span className="font-sans text-sm text-brand mt-auto">Read the setup guide &rarr;</span>
              </Link>
            ))}
          </div>
        </div>

        <div className="u-container max-w-4xl mb-16">
          <div className="p-10 rounded-md border border-dark-faded flex items-center justify-between gap-10 flex-wrap bg-white">
            <div className="flex-1 min-w-[280px]">
              <h3 className="font-sans font-medium text-fluid-h4 text-dark mb-3">
                Don&rsquo;t see the data source you need?
              </h3>
              <p className="font-sans text-sm text-dark opacity-70 leading-relaxed max-w-xl">
                We only publish a connector guide once it&rsquo;s live and documented against the real
                API — tell us which platform you&rsquo;re waiting on and we&rsquo;ll prioritize it.
              </p>
            </div>
            <Link
              href="/contact"
              className="font-sans text-sm text-dark px-6 py-3 rounded-full border border-dark-faded hover:opacity-70 transition-opacity flex-shrink-0"
            >
              Talk to our team
            </Link>
          </div>
        </div>

        <FAQ items={faqItems} />
      </main>

      <CtaBanner />
      <Footer />
    </ClientLayout>
  );
}
