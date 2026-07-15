"use client";

import { useState } from "react";
import Image from "next/image";
import { BlogFeed } from "../types";
import { formatDistanceToNow } from "date-fns";
import { Badge } from "@/components/ui/badge";

interface AdaptiveFeedCardProps {
  blog: BlogFeed;
}

function getCompanyDomain(company: string): string {
  const map: Record<string, string> = {
    "OpenAI": "openai.com",
    "AWS": "aws.amazon.com",
    "GitHub": "github.com",
    "Cloudflare": "cloudflare.com",
    "Twilio": "twilio.com",
    "DigitalOcean": "digitalocean.com",
    "Atlassian": "atlassian.com",
    "Slack Engineering": "slack.com",
    "Figma": "figma.com",
    "Notion": "notion.so",
    "Asana": "asana.com",
    "Trello": "trello.com",
    "Zapier": "zapier.com",
    "Airtable": "airtable.com",
    "Canva": "canva.com",
    "JetBrains": "jetbrains.com",
    "Vercel": "vercel.com",
    "NVIDIA": "nvidia.com",
    "MongoDB": "mongodb.com",
    "Redis": "redis.io",
    "Postman": "postman.com",
    "Elastic": "elastic.co",
    "HashiCorp": "hashicorp.com",
    "JFrog": "jfrog.com",
    "Neo4j": "neo4j.com",
    "PlanetScale": "planetscale.com",
    "VMware": "vmware.com",
    "Cisco": "cisco.com",
    "Google Developers": "developers.google.com",
    "Android Developers": "developer.android.com",
    "Microsoft Research": "microsoft.com",
    "Visual Studio Code": "code.visualstudio.com",
    "TensorFlow": "tensorflow.org",
    "Hugging Face": "huggingface.co",
    "Together AI": "together.ai",
    "Kubernetes": "kubernetes.io",
    "Linux Foundation": "linuxfoundation.org",
    "Red Hat": "redhat.com",
    "SUSE": "suse.com",
    "MariaDB": "mariadb.org",
    "Go": "go.dev",
    "Rust": "rust-lang.org",
    "Node.js": "nodejs.org",
    "Stripe Engineering": "stripe.com",
    "Azure": "azure.microsoft.com",
    "Bazel": "bazel.build",
    "CNCF": "cncf.io",
    "Camunda": "camunda.com",
    "Chromium": "chromium.org",
    "CircleCI": "circleci.com",
    "CouchDB": "couchdb.org",
    "Dagster": "dagster.io",
    "Discord": "discord.com",
    "DuckDB": "duckdb.org",
    "Fly.io": "fly.io",
    "GitLab": "gitlab.com",
    "Groundcover": "groundcover.com",
    "Harness": "harness.io",
    "Helm": "helm.sh",
    "Heroku": "heroku.com",
    "Humanitec": "humanitec.com",
    "InfluxData": "influxdata.com",
    "Istio": "istio.io",
    "Linode": "linode.com",
    "LogRocket": "logrocket.com",
    "MLflow": "mlflow.org",
    "Mirantis": "mirantis.com",
    "Mozilla Hacks": "mozilla.org",
    "Nango": "nango.dev",
    "Neon": "neon.tech",
    "Nuxt": "nuxt.com",
    "Percona": "percona.com",
    "Prisma": "prisma.io",
    "Pulumi": "pulumi.com",
    "Redpanda": "redpanda.com",
    "Remix": "remix.run",
    "Resend": "resend.com",
    "RunPod": "runpod.io",
    "ScyllaDB": "scylladb.com",
    "Sentry": "sentry.io",
    "SingleStore": "singlestore.com",
    "Snyk": "snyk.io",
    "SonarSource": "sonarsource.com",
    "Sourcegraph": "sourcegraph.com",
    "Spotify Engineering": "spotify.com",
    "Spring": "spring.io",
    "StarRocks": "starrocks.io",
    "Teleport": "goteleport.com",
    "Tinybird": "tinybird.co",
    "Trino": "trino.io",
    "Docker": "docker.com",
    "Google AI": "ai.google",
  };
  return map[company] || `${company.toLowerCase().replace(/\s+/g, "")}.com`;
}

function getHandle(company: string) {
  return `@${company.replace(/\s+/g, "").toLowerCase()}`;
}

function isYoutubeFeed(blog: BlogFeed): boolean {
  return blog.source_type === "youtube" || /youtube\.com\/watch/i.test(blog.url);
}

function isTwitterFeed(blog: BlogFeed): boolean {
  return blog.source_type === "twitter" || /(?:twitter\.com|x\.com)\/[^/]+\/status\//i.test(blog.url);
}

function getYoutubeLink(blog: BlogFeed): string | null {
  if (isYoutubeFeed(blog)) {
    return blog.url;
  }
  const ytRegex = /(https?:\/\/(?:www\.)?(?:youtube\.com\/watch\?v=|youtu\.be\/)[^\s]+)/i;
  const match = (blog.url || "").match(ytRegex) || (blog.summary || "").match(ytRegex);
  return match ? match[1] : null;
}

function getXLink(blog: BlogFeed): string | null {
  const xRegex = /(https?:\/\/(?:www\.)?(?:twitter\.com|x\.com)\/[^\s]+)/i;
  const match = (blog.url || "").match(xRegex) || (blog.summary || "").match(xRegex);
  return match ? match[1] : null;
}

export function AdaptiveFeedCard({ blog }: AdaptiveFeedCardProps) {
  const [imgError, setImgError] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const imageUrl = blog.image_url;
  const isYoutube = isYoutubeFeed(blog);
  const isTwitter = isTwitterFeed(blog);
  const openUrl = blog.url;
  const domain = getCompanyDomain(blog.company);
  const logoUrl = `https://logo.clearbit.com/${domain}`;

  let timeAgo = "";
  if (blog.published_at) {
    try {
      timeAgo = formatDistanceToNow(new Date(blog.published_at), { addSuffix: true }).replace("about ", "");
    } catch {
      timeAgo = "";
    }
  }

  const showImage = imageUrl && !imgError;

  return (
    <article
      className="relative flex flex-col h-full gap-3 p-4 hover:bg-muted/30 transition-colors cursor-pointer group border border-border rounded-xl bg-card shadow-sm"
      onClick={(e) => {
        const target = e.target as HTMLElement;
        if (!target.closest("a") && !target.closest("button")) {
          window.open(openUrl, "_blank");
        }
      }}
    >
      {blog.isTrending && (
        <Badge
          variant="secondary"
          className="absolute top-3 right-3 z-10 bg-primary/10 text-primary border-primary/20 text-xs font-semibold px-2 py-0.5"
        >
          #trending
        </Badge>
      )}

      <div className="flex gap-3 h-full">
        <div className="flex-shrink-0">
          <div className="w-10 h-10 rounded-full flex items-center justify-center font-bold overflow-hidden bg-muted border border-border">
            {!logoError ? (
              <Image
                src={logoUrl}
                alt={blog.company}
                width={40}
                height={40}
                className="object-contain"
                unoptimized
                onError={() => setLogoError(true)}
              />
            ) : (
              <span className={`text-sm font-semibold ${isYoutube ? "text-red-600" : isTwitter ? "text-sky-500" : "text-primary"}`}>
                {blog.company.charAt(0).toUpperCase()}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-hidden text-sm min-w-0">
              <span className="font-bold text-foreground truncate hover:underline">{blog.company}</span>
              <span className="text-muted-foreground truncate">{getHandle(blog.company)}</span>
              {timeAgo && (
                <>
                  <span className="text-muted-foreground">·</span>
                  <span className="text-muted-foreground whitespace-nowrap">{timeAgo}</span>
                </>
              )}
            </div>
          </div>

          <div className="mt-1">
            <h3 className="text-base font-semibold text-foreground mb-1">
              {blog.title}
            </h3>
            {blog.summary && (
              <p className="text-sm text-foreground/90 mb-2 whitespace-pre-wrap line-clamp-4">
                {blog.summary}
              </p>
            )}
          </div>

          {showImage ? (
            <div className="mt-2 relative w-full h-64 md:h-80 rounded-2xl overflow-hidden border border-border bg-muted">
              <Image
                src={imageUrl}
                alt={blog.title}
                fill
                sizes="(max-width: 768px) 100vw, 50vw"
                unoptimized={imageUrl.toLowerCase().includes(".gif")}
                className="object-cover"
                onError={() => setImgError(true)}
              />
              {isYoutube && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/30 transition-colors">
                  <div className="w-14 h-14 rounded-full bg-red-600/90 text-white flex items-center justify-center shadow-lg">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  </div>
                </div>
              )}
              {isTwitter && (
                <div className="absolute top-3 right-3 z-10">
                  <div className="w-8 h-8 rounded-full bg-sky-500/90 text-white flex items-center justify-center shadow-lg">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                    </svg>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="mt-2 relative w-full h-48 rounded-2xl overflow-hidden border border-border bg-gradient-to-br from-muted/80 to-muted flex items-center justify-center">
              {!logoError ? (
                <Image
                  src={logoUrl}
                  alt={blog.company}
                  width={80}
                  height={80}
                  className="object-contain opacity-60"
                  unoptimized
                  onError={() => setLogoError(true)}
                />
              ) : (
                <div className="flex flex-col items-center gap-2 text-muted-foreground">
                  <span className="text-4xl font-bold opacity-30">{blog.company.charAt(0)}</span>
                  <span className="text-xs opacity-50">{blog.company}</span>
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-between mt-3 text-muted-foreground">
            <div className="flex items-center gap-4">
              <a
                href={openUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`flex items-center gap-2 transition-colors p-1.5 -ml-1.5 rounded-full ${
                  isYoutube
                    ? "hover:text-red-500 hover:bg-red-500/10"
                    : isTwitter
                    ? "hover:text-sky-500 hover:bg-sky-500/10"
                    : "hover:text-primary hover:bg-primary/10"
                }`}
                aria-label={isYoutube ? "Watch on YouTube" : isTwitter ? "View on X" : "Open Article"}
              >
                {isYoutube ? (
                  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33 2.78 2.78 0 0 0 1.94 2c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.33 29 29 0 0 0-.46-5.33z" />
                    <polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02" />
                  </svg>
                ) : isTwitter ? (
                  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                  </svg>
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                    <polyline points="15 3 21 3 21 9" />
                    <line x1="10" y1="14" x2="21" y2="3" />
                  </svg>
                )}
              </a>




            </div>

            {blog.skills && blog.skills.length > 0 && (
              <div className="flex gap-1 overflow-x-auto no-scrollbar">
                {blog.skills.slice(0, 2).map((skill, i) => (
                  <span key={i} className="text-xs px-2 py-0.5 bg-muted rounded-full text-muted-foreground whitespace-nowrap">
                    {skill}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
