import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { GuideView } from "@/components/guide-view";
import { siteUrl } from "@/components/site-url";
import { guideStoreFromEnvironment } from "@/guides/store";

const findGuide = cache((slug: string) => guideStoreFromEnvironment().get(slug));

export async function generateMetadata({ params }: PageProps<"/apps/[slug]">): Promise<Metadata> {
  const record = await findGuide((await params).slug);
  if (record === null) {
    return { title: "No guide yet · OAuth Runway" };
  }
  return { title: `${record.name} OAuth app setup and approval · OAuth Runway`, description: record.summary };
}

export default async function GuidePage({ params }: PageProps<"/apps/[slug]">) {
  await connection();
  const { slug } = await params;
  const record = await findGuide(slug);
  if (record === null) {
    notFound();
  }
  return <GuideView record={record} url={`${siteUrl()}/apps/${record.slug}`} />;
}
