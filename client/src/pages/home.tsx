import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { apiEndpoints } from "@shared/schema";
import type { ApiEndpoint } from "@shared/schema";
import {
  Sun,
  Moon,
  Zap,
  Shield,
  Globe,
  Copy,
  Play,
  ChevronRight,
  Terminal,
  Youtube,
  Share2,
  Wrench,
  Server,
  ArrowRight,
  Code2,
  Activity,
  ExternalLink,
  Loader2,
  Sparkles,
  Repeat,
  Smile,
  Search,
  Database,
  Brain,
  Layers,
  Cpu,
  Gauge,
  Cloud,
  Tv,
  DollarSign,
  BookOpen,
  CheckCircle,
  Image,
  Music,
  GraduationCap,
  Type,
  Newspaper,
  Trophy,
  Clapperboard,
} from "lucide-react";

const iconMap: Record<string, React.ReactNode> = {
  youtube: <Youtube className="w-4 h-4" />,
  share2: <Share2 className="w-4 h-4" />,
  wrench: <Wrench className="w-4 h-4" />,
  server: <Server className="w-4 h-4" />,
  sparkles: <Sparkles className="w-4 h-4" />,
  repeat: <Repeat className="w-4 h-4" />,
  smile: <Smile className="w-4 h-4" />,
  search: <Search className="w-4 h-4" />,
  globe: <Globe className="w-4 h-4" />,
  database: <Database className="w-4 h-4" />,
  brain: <Brain className="w-4 h-4" />,
  cloud: <Cloud className="w-4 h-4" />,
  tv: <Tv className="w-4 h-4" />,
  "dollar-sign": <DollarSign className="w-4 h-4" />,
  "book-open": <BookOpen className="w-4 h-4" />,
  "check-circle": <CheckCircle className="w-4 h-4" />,
  image: <Image className="w-4 h-4" />,
  music: <Music className="w-4 h-4" />,
  "graduation-cap": <GraduationCap className="w-4 h-4" />,
  type: <Type className="w-4 h-4" />,
  newspaper: <Newspaper className="w-4 h-4" />,
  trophy: <Trophy className="w-4 h-4" />,
  clapperboard: <Clapperboard className="w-4 h-4" />,
};

const methodColors: Record<string, string> = {
  GET: "bg-emerald-500/15 text-emerald-400 dark:text-emerald-400",
  POST: "bg-blue-500/15 text-blue-400 dark:text-blue-400",
  PUT: "bg-amber-500/15 text-amber-400 dark:text-amber-400",
  DELETE: "bg-red-500/15 text-red-400 dark:text-red-400",
};

function MethodBadge({ method }: { method: string }) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded font-mono text-xs font-bold ${methodColors[method] || ""}`}
      data-testid={`badge-method-${method}`}
    >
      {method}
    </span>
  );
}

function AnimatedBackground() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      <div className="absolute -top-40 -right-40 w-[500px] h-[500px] rounded-full bg-gradient-to-br from-primary/8 to-transparent blur-3xl" />
      <div className="absolute -bottom-40 -left-40 w-[500px] h-[500px] rounded-full bg-gradient-to-tr from-blue-500/6 to-transparent blur-3xl" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] rounded-full bg-gradient-to-b from-primary/3 to-transparent blur-3xl" />
    </div>
  );
}

function GridPattern() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none opacity-[0.03] dark:opacity-[0.04]">
      <svg className="absolute inset-0 w-full h-full" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="grid" width="60" height="60" patternUnits="userSpaceOnUse">
            <path d="M 60 0 L 0 0 0 60" fill="none" stroke="currentColor" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#grid)" />
      </svg>
    </div>
  );
}

function HeroSection() {
  const [endpointCount, setEndpointCount] = useState(0);
  const totalEndpoints = apiEndpoints.reduce((sum, cat) => sum + cat.endpoints.length, 0);

  useEffect(() => {
    const timer = setTimeout(() => setEndpointCount(totalEndpoints), 300);
    return () => clearTimeout(timer);
  }, [totalEndpoints]);

  return (
    <section className="relative pt-24 pb-20 md:pt-36 md:pb-32 overflow-hidden">
      <AnimatedBackground />
      <GridPattern />

      <div className="relative max-w-5xl mx-auto px-4 sm:px-6 text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <Badge variant="outline" className="mb-6 px-4 py-1.5 text-xs font-mono border-primary/20" data-testid="badge-version">
            <span className="w-2 h-2 rounded-full bg-emerald-400 mr-2 animate-pulse" />
            v2.0 -- <span data-testid="text-endpoint-count">{endpointCount}</span>+ Endpoints Live
          </Badge>
        </motion.div>

        <motion.h1
          className="text-5xl sm:text-6xl md:text-7xl lg:text-8xl font-bold tracking-tight mb-6 leading-[0.95]"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
        >
          <span className="text-foreground">Silva</span>{" "}
          <span className="bg-gradient-to-r from-primary via-emerald-400 to-primary bg-clip-text text-transparent">API</span>
        </motion.h1>

        <motion.p
          className="text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto mb-4"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
        >
          A fast, modern REST API for media utilities, AI tools, and social media downloading. No API key required.
        </motion.p>

        <motion.div
          className="flex flex-wrap items-center justify-center gap-3 mb-10"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.25 }}
        >
          {["AI Powered", "Free to Use", "Real-time", "No Auth"].map((tag) => (
            <span key={tag} className="text-xs text-muted-foreground/70 font-mono px-2.5 py-1 rounded-md border border-border/50 bg-muted/30">
              {tag}
            </span>
          ))}
        </motion.div>

        <motion.div
          className="flex flex-col sm:flex-row items-center justify-center gap-3"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.3 }}
        >
          <Button size="lg" asChild>
            <a href="#docs" data-testid="link-docs">
              Explore Docs
              <ArrowRight className="w-4 h-4 ml-2" />
            </a>
          </Button>
          <Button variant="outline" size="lg" asChild>
            <a href="#playground" data-testid="link-playground">
              <Terminal className="w-4 h-4 mr-2" />
              Try Playground
            </a>
          </Button>
        </motion.div>

        <motion.div
          className="mt-14 relative"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
        >
          <Card className="max-w-2xl mx-auto text-left overflow-visible border-primary/10">
            <CardContent className="p-5 sm:p-6">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-3 h-3 rounded-full bg-red-500/60" />
                <div className="w-3 h-3 rounded-full bg-amber-500/60" />
                <div className="w-3 h-3 rounded-full bg-emerald-500/60" />
                <span className="ml-auto text-[10px] text-muted-foreground/50 font-mono uppercase tracking-wider">terminal</span>
              </div>
              <pre className="font-mono text-xs sm:text-sm leading-relaxed overflow-x-auto">
                <code>
                  <span className="text-muted-foreground">$</span>{" "}
                  <span className="text-primary">curl</span>{" "}
                  <span className="text-foreground">/api/ai/chat</span>{" "}
                  <span className="text-muted-foreground">-d</span>{" "}
                  <span className="text-amber-400">'{`{"prompt":"Hello"}`}'</span>
                  {"\n\n"}
                  <span className="text-muted-foreground">{"{"}</span>
                  {"\n"}
                  {"  "}<span className="text-emerald-400">"status"</span>: <span className="text-amber-400">true</span>,
                  {"\n"}
                  {"  "}<span className="text-emerald-400">"creator"</span>: <span className="text-amber-400">"Silva Tech"</span>,
                  {"\n"}
                  {"  "}<span className="text-emerald-400">"result"</span>: {"{ "}
                  <span className="text-emerald-400">"reply"</span>: <span className="text-amber-400">"Hello! How can I help?"</span>
                  {" }"}
                  {"\n"}
                  <span className="text-muted-foreground">{"}"}</span>
                </code>
              </pre>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </section>
  );
}

function StatsSection() {
  const totalEndpoints = apiEndpoints.reduce((sum, cat) => sum + cat.endpoints.length, 0);

  const stats = [
    { icon: <Layers className="w-5 h-5" />, value: `${totalEndpoints}+`, label: "Endpoints" },
    { icon: <Cpu className="w-5 h-5" />, value: `${apiEndpoints.length}`, label: "Categories" },
    { icon: <Brain className="w-5 h-5" />, value: "5", label: "AI Models" },
    { icon: <Gauge className="w-5 h-5" />, value: "<200ms", label: "Avg Response" },
  ];

  return (
    <section className="py-12 max-w-5xl mx-auto px-4 sm:px-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {stats.map((stat, i) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.4, delay: i * 0.08 }}
          >
            <Card className="overflow-visible text-center" data-testid={`card-stat-${stat.label.toLowerCase()}`}>
              <CardContent className="p-5">
                <div className="w-10 h-10 rounded-md bg-primary/10 flex items-center justify-center mx-auto mb-3 text-primary">
                  {stat.icon}
                </div>
                <div className="text-2xl font-bold font-mono text-foreground mb-0.5" data-testid={`text-stat-value-${stat.label.toLowerCase()}`}>{stat.value}</div>
                <div className="text-xs text-muted-foreground">{stat.label}</div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

function FeaturesSection() {
  const features = [
    {
      icon: <Brain className="w-5 h-5 text-primary" />,
      title: "AI Powered",
      description: "Chat, translate, summarize, explain code, and generate images with AI.",
    },
    {
      icon: <Zap className="w-5 h-5 text-primary" />,
      title: "Lightning Fast",
      description: "Optimized for speed with minimal overhead and instant responses.",
    },
    {
      icon: <Shield className="w-5 h-5 text-primary" />,
      title: "No Auth Required",
      description: "Public endpoints with built-in rate limiting. No API keys needed.",
    },
    {
      icon: <Globe className="w-5 h-5 text-primary" />,
      title: "Multi-Platform",
      description: "YouTube, Instagram, TikTok, Twitter, Facebook, and more.",
    },
    {
      icon: <Code2 className="w-5 h-5 text-primary" />,
      title: "Clean JSON",
      description: "Consistent, well-structured JSON responses across all endpoints.",
    },
    {
      icon: <Terminal className="w-5 h-5 text-primary" />,
      title: "Interactive Playground",
      description: "Test all endpoints live with our built-in API playground.",
    },
  ];

  return (
    <section className="py-16 md:py-24 max-w-6xl mx-auto px-4 sm:px-6">
      <div className="text-center mb-12">
        <motion.h2
          className="text-2xl sm:text-3xl font-bold mb-3"
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
        >
          Built for developers
        </motion.h2>
        <p className="text-muted-foreground max-w-lg mx-auto">
          Everything you need for media utilities and AI, wrapped in a clean REST API.
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {features.map((feature, i) => (
          <motion.div
            key={feature.title}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.4, delay: i * 0.08 }}
          >
            <Card className="h-full hover-elevate overflow-visible" data-testid={`card-feature-${feature.title.toLowerCase().replace(/\s+/g, "-")}`}>
              <CardContent className="p-5">
                <div className="w-10 h-10 rounded-md bg-primary/10 flex items-center justify-center mb-3">
                  {feature.icon}
                </div>
                <h3 className="font-semibold mb-1">{feature.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{feature.description}</p>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

function EndpointCard({
  endpoint,
  onSelect,
}: {
  endpoint: ApiEndpoint;
  onSelect: (e: ApiEndpoint) => void;
}) {
  return (
    <button
      className="w-full text-left p-3 rounded-md hover-elevate active-elevate-2 transition-colors flex items-center gap-3 group"
      onClick={() => onSelect(endpoint)}
      data-testid={`button-endpoint-${endpoint.path.replace(/\//g, "-")}`}
    >
      <MethodBadge method={endpoint.method} />
      <span className="font-mono text-sm flex-1 truncate">{endpoint.path}</span>
      <ChevronRight className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 visibility-visible transition-opacity" />
    </button>
  );
}

function DocsSection({ onSelectEndpoint }: { onSelectEndpoint: (e: ApiEndpoint) => void }) {
  return (
    <section id="docs" className="relative py-16 md:py-24 max-w-6xl mx-auto px-4 sm:px-6">
      <div className="text-center mb-12">
        <motion.h2
          className="text-2xl sm:text-3xl font-bold mb-3"
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
        >
          API Documentation
        </motion.h2>
        <p className="text-muted-foreground max-w-lg mx-auto">
          Complete endpoint reference with examples and parameters.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {apiEndpoints.map((category, catIdx) => (
          <motion.div
            key={category.category}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.4, delay: catIdx * 0.05 }}
          >
            <Card className="overflow-visible h-full" data-testid={`card-category-${category.category.toLowerCase()}`}>
              <CardContent className="p-5">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 rounded-md bg-primary/10 flex items-center justify-center text-primary">
                    {iconMap[category.icon]}
                  </div>
                  <h3 className="font-semibold" data-testid={`text-category-${category.category.toLowerCase()}`}>{category.category}</h3>
                  <Badge variant="secondary" className="ml-auto text-xs" data-testid={`badge-count-${category.category.toLowerCase()}`}>
                    {category.endpoints.length}
                  </Badge>
                </div>
                <div className="space-y-1">
                  {category.endpoints.map((endpoint) => (
                    <EndpointCard
                      key={endpoint.path}
                      endpoint={endpoint as unknown as ApiEndpoint}
                      onSelect={onSelectEndpoint}
                    />
                  ))}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

function PlaygroundSection({
  selectedEndpoint,
  onSelectEndpoint,
}: {
  selectedEndpoint: ApiEndpoint | null;
  onSelectEndpoint: (e: ApiEndpoint) => void;
}) {
  const [params, setParams] = useState<Record<string, string>>({});
  const [response, setResponse] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const activeEndpoint = selectedEndpoint || (apiEndpoints[0].endpoints[0] as unknown as ApiEndpoint);

  const handleTest = async () => {
    setLoading(true);
    setResponse("");
    try {
      let url = activeEndpoint.path;
      if (activeEndpoint.method === "GET" && Object.keys(params).length > 0) {
        const searchParams = new URLSearchParams();
        Object.entries(params).forEach(([key, value]) => {
          if (value) searchParams.set(key, value);
        });
        url += "?" + searchParams.toString();
      }

      const options: RequestInit = {
        method: activeEndpoint.method,
        headers: { "Content-Type": "application/json" },
      };

      if (activeEndpoint.method === "POST" && Object.keys(params).length > 0) {
        options.body = JSON.stringify(params);
      }

      const res = await fetch(url, options);
      const data = await res.json();
      setResponse(JSON.stringify(data, null, 2));
    } catch (err: any) {
      setResponse(JSON.stringify({ status: false, error: err.message }, null, 2));
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    if (response) {
      navigator.clipboard.writeText(response);
      toast({ title: "Copied to clipboard" });
    }
  };

  const handleCopyCurl = () => {
    let curl = `curl`;
    if (activeEndpoint.method !== "GET") {
      curl += ` -X ${activeEndpoint.method}`;
    }
    const baseUrl = window.location.origin;
    if (activeEndpoint.method === "GET" && Object.keys(params).some((k) => params[k])) {
      const sp = new URLSearchParams();
      Object.entries(params).forEach(([k, v]) => { if (v) sp.set(k, v); });
      curl += ` "${baseUrl}${activeEndpoint.path}?${sp.toString()}"`;
    } else if (activeEndpoint.method === "POST" && Object.keys(params).some((k) => params[k])) {
      curl += ` -H "Content-Type: application/json"`;
      curl += ` -d '${JSON.stringify(params)}'`;
      curl += ` "${baseUrl}${activeEndpoint.path}"`;
    } else {
      curl += ` "${baseUrl}${activeEndpoint.path}"`;
    }
    navigator.clipboard.writeText(curl);
    toast({ title: "cURL copied to clipboard" });
  };

  return (
    <section id="playground" className="relative py-16 md:py-24 max-w-6xl mx-auto px-4 sm:px-6">
      <div className="text-center mb-12">
        <motion.h2
          className="text-2xl sm:text-3xl font-bold mb-3"
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
        >
          API Playground
        </motion.h2>
        <p className="text-muted-foreground max-w-lg mx-auto">
          Test endpoints live. Select an endpoint, fill in parameters, and hit send.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4">
          <Card className="overflow-visible">
            <CardContent className="p-4">
              <h4 className="text-sm font-medium text-muted-foreground mb-3">Endpoints</h4>
              <ScrollArea className="h-[420px]">
                <div className="space-y-1 pr-3">
                  {apiEndpoints.map((cat) => (
                    <div key={cat.category} className="mb-3">
                      <div className="flex items-center gap-1.5 mb-1.5 px-1">
                        <span className="text-primary">{iconMap[cat.icon]}</span>
                        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                          {cat.category}
                        </span>
                      </div>
                      {cat.endpoints.map((ep) => {
                        const isActive = activeEndpoint.path === ep.path;
                        return (
                          <button
                            key={ep.path}
                            className={`w-full text-left px-2 py-1.5 rounded-md text-sm font-mono flex items-center gap-2 transition-colors ${
                              isActive
                                ? "bg-primary/10 text-primary"
                                : "text-muted-foreground hover-elevate"
                            }`}
                            onClick={() => {
                              onSelectEndpoint(ep as unknown as ApiEndpoint);
                              setParams({});
                              setResponse("");
                            }}
                            data-testid={`button-select-${ep.path.replace(/\//g, "-")}`}
                          >
                            <MethodBadge method={ep.method} />
                            <span className="truncate text-xs">{ep.path.split("/").slice(2).join("/")}</span>
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-8 space-y-4">
          <Card className="overflow-visible">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center flex-wrap gap-2 mb-4">
                <MethodBadge method={activeEndpoint.method} />
                <code className="text-sm font-mono text-foreground">{activeEndpoint.path}</code>
              </div>
              <p className="text-sm text-muted-foreground mb-4">{activeEndpoint.description}</p>

              {activeEndpoint.params.length > 0 && (
                <div className="space-y-3 mb-4">
                  {activeEndpoint.params.map((param) => (
                    <div key={param.name}>
                      <label className="text-xs font-medium text-muted-foreground flex items-center gap-1 mb-1">
                        {param.name}
                        {param.required && <span className="text-destructive">*</span>}
                        <span className="text-muted-foreground/60 font-normal ml-1">({param.type})</span>
                      </label>
                      <Input
                        placeholder={
                          activeEndpoint.example[param.name] !== undefined
                            ? String(activeEndpoint.example[param.name])
                            : param.description
                        }
                        value={params[param.name] || ""}
                        onChange={(e) => setParams((p) => ({ ...p, [param.name]: e.target.value }))}
                        className="font-mono text-sm"
                        data-testid={`input-param-${param.name}`}
                      />
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <Button onClick={handleTest} disabled={loading} data-testid="button-send">
                  {loading ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Play className="w-4 h-4 mr-2" />
                  )}
                  {loading ? "Sending..." : "Send Request"}
                </Button>
                <Button variant="outline" onClick={handleCopyCurl} data-testid="button-copy-curl">
                  <Terminal className="w-4 h-4 mr-2" />
                  Copy cURL
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="overflow-visible">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h4 className="text-sm font-medium text-muted-foreground">Response</h4>
                {response && (
                  <Button variant="ghost" size="icon" onClick={handleCopy} data-testid="button-copy-response">
                    <Copy className="w-4 h-4" />
                  </Button>
                )}
              </div>
              <ScrollArea className="h-[280px]">
                <pre className="font-mono text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-all">
                  {response ? (
                    <code data-testid="text-response">{response}</code>
                  ) : (
                    <code className="text-muted-foreground">
                      {"// Response will appear here after sending a request"}
                    </code>
                  )}
                </pre>
              </ScrollArea>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}

function ResponseFormatSection() {
  return (
    <section className="py-16 md:py-24 max-w-4xl mx-auto px-4 sm:px-6">
      <div className="text-center mb-12">
        <motion.h2
          className="text-2xl sm:text-3xl font-bold mb-3"
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
        >
          Response Format
        </motion.h2>
        <p className="text-muted-foreground max-w-lg mx-auto">
          All endpoints follow a consistent JSON response structure.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="overflow-visible">
          <CardContent className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-2 h-2 rounded-full bg-emerald-400" />
              <h4 className="text-sm font-medium">Success Response</h4>
            </div>
            <pre className="font-mono text-xs sm:text-sm leading-relaxed bg-muted/30 rounded-md p-4">
              <code>
                {"{\n"}
                {"  "}<span className="text-emerald-400">"status"</span>: <span className="text-amber-400">true</span>,{"\n"}
                {"  "}<span className="text-emerald-400">"creator"</span>: <span className="text-amber-400">"Silva Tech"</span>,{"\n"}
                {"  "}<span className="text-emerald-400">"result"</span>: {"{ ... }"}{"\n"}
                {"}"}
              </code>
            </pre>
          </CardContent>
        </Card>

        <Card className="overflow-visible">
          <CardContent className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-2 h-2 rounded-full bg-red-400" />
              <h4 className="text-sm font-medium">Error Response</h4>
            </div>
            <pre className="font-mono text-xs sm:text-sm leading-relaxed bg-muted/30 rounded-md p-4">
              <code>
                {"{\n"}
                {"  "}<span className="text-emerald-400">"status"</span>: <span className="text-amber-400">false</span>,{"\n"}
                {"  "}<span className="text-emerald-400">"creator"</span>: <span className="text-amber-400">"Silva Tech"</span>,{"\n"}
                {"  "}<span className="text-emerald-400">"error"</span>: <span className="text-amber-400">"Message"</span>{"\n"}
                {"}"}
              </code>
            </pre>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4 overflow-visible">
        <CardContent className="p-5">
          <h4 className="text-sm font-medium mb-3">HTTP Status Codes</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
            {[
              { code: "200", label: "Success", color: "text-emerald-400" },
              { code: "400", label: "Bad Request - Invalid parameters", color: "text-amber-400" },
              { code: "404", label: "Not Found - Resource missing", color: "text-amber-400" },
              { code: "429", label: "Rate Limited - Too many requests", color: "text-red-400" },
              { code: "500", label: "Server Error - Internal failure", color: "text-red-400" },
            ].map((item) => (
              <div key={item.code} className="flex items-center gap-2 py-1">
                <code className={`font-mono font-bold ${item.color}`}>{item.code}</code>
                <span className="text-muted-foreground">{item.label}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t py-8 mt-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-primary" />
            <span className="font-semibold text-sm">Silva API</span>
            <span className="text-xs text-muted-foreground">by Silva Tech</span>
          </div>
          <div className="flex items-center flex-wrap gap-4 text-sm text-muted-foreground">
            <a href="#docs" className="hover:text-foreground transition-colors" data-testid="link-footer-docs">
              Documentation
            </a>
            <a href="#playground" className="hover:text-foreground transition-colors" data-testid="link-footer-playground">
              Playground
            </a>
            <a href="/api/status" target="_blank" rel="noopener" className="hover:text-foreground transition-colors flex items-center gap-1" data-testid="link-footer-status">
              Status
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default function Home() {
  const [selectedEndpoint, setSelectedEndpoint] = useState<ApiEndpoint | null>(null);
  const { theme, toggleTheme } = useTheme();

  const handleSelectEndpoint = (ep: ApiEndpoint) => {
    setSelectedEndpoint(ep);
    const el = document.getElementById("playground");
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <nav className="sticky top-0 z-50 border-b bg-background/80 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Zap className="w-5 h-5 text-primary" />
            <span className="font-bold text-lg tracking-tight">Silva API</span>
          </div>
          <div className="hidden sm:flex items-center gap-1">
            <Button variant="ghost" size="sm" asChild>
              <a href="#docs" data-testid="link-nav-docs">Docs</a>
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <a href="#playground" data-testid="link-nav-playground">Playground</a>
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <a href="/api/status" target="_blank" rel="noopener" data-testid="link-nav-status">Status</a>
            </Button>
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              data-testid="button-theme-toggle"
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </Button>
          </div>
        </div>
      </nav>

      <HeroSection />
      <StatsSection />
      <FeaturesSection />
      <DocsSection onSelectEndpoint={handleSelectEndpoint} />
      <PlaygroundSection
        selectedEndpoint={selectedEndpoint}
        onSelectEndpoint={setSelectedEndpoint}
      />
      <ResponseFormatSection />
      <Footer />
    </div>
  );
}
