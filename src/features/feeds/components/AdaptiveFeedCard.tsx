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

function extractYoutubeId(url: string): string | null {
  const match = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&?#]+)/);
  return match ? match[1] : null;
}

export function AdaptiveFeedCard({ blog }: AdaptiveFeedCardProps) {
  const [imgError, setImgError] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const [ytHover, setYtHover] = useState(false);
  const imageUrl = blog.image_url;
  const isYoutube = isYoutubeFeed(blog);
  const isTwitter = isTwitterFeed(blog);
  const openUrl = blog.url;
  const domain = getCompanyDomain(blog.company);
  const logoUrl = `https://logo.clearbit.com/${domain}`;
  const ytVideoId = isYoutube ? extractYoutubeId(blog.url) : null;

  let timeAgo = "";
  if (blog.published_at) {
    try {
      timeAgo = formatDistanceToNow(new Date(blog.published_at), { addSuffix: true }).replace("about ", "");
    } catch {
      timeAgo = "";
    }
  }

  const heading = (() => {
    const title = (blog.title || "").replace(/\.{3}$|…$/g, "").trim();
    const summary = (blog.summary || "").replace(/\.{3}$|…$/g, "").trim();
    if (summary && summary.length > 30 && summary.split(" ").length >= 5) {
      return summary;
    }
    return title || summary || "Untitled";
  })();
  const showImage = imageUrl && !imgError;

  return (
    <article
      className="relative flex flex-col h-full border border-border rounded-xl bg-card shadow-sm hover:shadow-md transition-shadow cursor-pointer"
      onClick={(e) => {
        const target = e.target as HTMLElement;
        if (!target.closest("a") && !target.closest("button")) {
          window.open(openUrl, "_blank");
        }
      }}
    >
      <div className="flex flex-col flex-1 p-3 gap-1.5 relative">
        {blog.isTrending && (
          <Badge
            variant="secondary"
            className="absolute top-2 right-2 z-10 bg-primary/90 text-primary-foreground text-xs font-semibold px-2 py-0.5"
          >
            #trending
          </Badge>
        )}
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-full flex-shrink-0 flex items-center justify-center font-bold overflow-hidden bg-muted border border-border">
            {!logoError ? (
              <Image
                src={logoUrl}
                alt={blog.company}
                width={28}
                height={28}
                className="object-contain"
                unoptimized
                onError={() => setLogoError(true)}
              />
            ) : (
              <span className="text-xs font-semibold text-primary">
                {blog.company.charAt(0).toUpperCase()}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-xs">
            <span className="font-semibold text-foreground">{blog.company}</span>
            <span className="text-muted-foreground">{getHandle(blog.company)}</span>
            {timeAgo && (
              <>
                <span className="text-muted-foreground">·</span>
                <span className="text-muted-foreground whitespace-nowrap">{timeAgo}</span>
              </>
            )}
          </div>
        </div>

        <h3 className="text-sm font-semibold text-foreground leading-relaxed">
          {heading}
        </h3>
      </div>

      <div
        className="mx-3 mb-3 relative w-[calc(100%-24px)] aspect-[16/9] bg-muted overflow-hidden rounded-lg border border-border"
        onMouseEnter={() => isYoutube && setYtHover(true)}
        onMouseLeave={() => isYoutube && setYtHover(false)}
      >
        {isYoutube && ytHover && ytVideoId ? (
          <iframe
            src={`https://www.youtube.com/embed/${ytVideoId}?autoplay=1&mute=1&loop=1&playlist=${ytVideoId}&controls=0&showinfo=0&rel=0&modestbranding=1`}
            className="absolute inset-0 w-full h-full"
            allow="autoplay; encrypted-media"
            allowFullScreen={false}
            title={blog.title}
          />
        ) : showImage ? (
          <>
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
                <div className="w-12 h-12 rounded-full bg-red-600/90 text-white flex items-center justify-center shadow-lg">
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </div>
              </div>
            )}
            {isTwitter && (
              <div className="absolute top-2 right-2 z-10">
                <div className="w-7 h-7 rounded-full bg-sky-500/90 text-white flex items-center justify-center shadow-lg">
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                  </svg>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-sky-500/20 via-purple-500/20 to-pink-500/20 flex flex-col items-center justify-center gap-2">
            {!logoError ? (
              <Image
                src={logoUrl}
                alt={blog.company}
                width={48}
                height={48}
                className="object-contain"
                unoptimized
                onError={() => setLogoError(true)}
              />
            ) : (
              <span className="text-4xl font-bold opacity-30">{blog.company.charAt(0).toUpperCase()}</span>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
