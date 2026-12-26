/*
  THE project data file.

  The hero chapters, the project list, /work and the progress rail all read
  from the `projects` array below. Order in the array is order on the site.

  To add a project:
    1. Copy the template below into the array.
    2. For a hero chapter, keep the `hero` block; delete it to list the
       project only. Whatever the emblem, the chapter gets depth, light and a
       shape the visitor can turn. Pick one:
         { kind: "text" }              no artwork: the project's name in 3D
         { kind: "svg", src: "..." }   a flat drawing, given depth. Copy
           public/emblems/_template.svg to public/emblems/<slug>.svg and draw
           it. `accentRegion` is the id of the part that turns amber.
         { kind: "shape", id: "..." }  optional: a shape built in code. See "How
           to write a shape" in docs/UPGRADE.md.
    3. Drop `accentRegion` unless the emblem is an SVG.
    4. Run `npm run check:projects` (it also runs before every build).

  `role`, `highlights`, `metrics`, `image`, `demo` and `paper` are optional:
  delete the lines you do not need. Only real numbers go in `metrics`, and only
  a real screenshot in `image` (save a PNG, JPG or WebP in src/content/screenshots/).

  Template:

  {
    slug: "my-project",
    name: "My Project",
    oneLine: "One sentence on what it does.",
    year: 2026,
    domain: "vision",
    role: "Solo build",
    summary: "Two to four sentences.",
    highlights: ["What it does, or what was hard."],
    metrics: [
      { label: "Test images", value: "120" },
      // With `compare`, the value is drawn on a line next to its counterpart.
      {
        label: "Accuracy",
        value: "91%",
        compare: {
          scale: [0, 100],
          from: { label: "Baseline", value: 84, text: "84%" },
          to: { label: "This model", value: 91 },
        },
      },
    ],
    stack: ["Python"],
    links: {
      repo: "https://github.com/Chinmoy-04/my-project",
      demo: "https://my-project.vercel.app",
      paper: "https://arxiv.org/abs/0000.00000",
    },
    image: {
      file: "my-project.webp",
      alt: "What the screenshot shows, in one sentence.",
    },
    hero: {
      emblem: { kind: "svg", src: "/emblems/my-project.svg" },
      accentRegion: "accent",
    },
  },
*/

import type { GeneratorId } from "@/engine/particles/generators";
import type { ShapeId } from "@/engine/particles/shapes";

export type ProjectDomain = "agents" | "vision" | "rag" | "data";

/** Every kind gets depth, light and the same interaction */
export type Emblem =
  /** A solid 3D shape built in code, in src/engine/particles/shapes/ */
  | { kind: "shape"; id: ShapeId }
  | { kind: "svg"; src: string; depth?: number }
  | { kind: "glb"; src: string }
  | { kind: "generator"; id: GeneratorId }
  | { kind: "text" };

export type Metric = {
  label: string;
  value: string;
  /**
   * Only when `value` has a like-for-like counterpart (the paper's score, the
   * baseline): draws both on one line. `to` is `value` as a number. Scale the
   * line to the metric's full range, or to a range that all of a project's
   * lines share.
   */
  compare?: {
    scale: [number, number];
    from: { label: string; value: number; text: string };
    to: { label: string; value: number };
  };
};

export type Project = {
  /** Used in URLs and anchors, e.g. #p-subspacead */
  slug: string;
  name: string;
  /** Shown in the hero chapter and the collapsed row */
  oneLine: string;
  year: number;
  domain: ProjectDomain;
  /** e.g. "Solo build", "Hackathon team" */
  role?: string;
  /** Two to four sentences, shown when the row expands */
  summary: string;
  /** Two to four bullets: what it does, what was hard */
  highlights?: string[];
  metrics?: Metric[];
  stack: string[];
  links: { repo?: string; demo?: string; paper?: string };
  /**
   * A real screenshot in src/content/screenshots/, shown in the open row. Never a
   * mock-up. Its size is read from the file, and Next.js resizes it for each screen.
   */
  image?: { file: string; alt: string };
  /** Omit to keep a project out of the hero */
  hero?: {
    emblem: Emblem;
    /** For SVG emblems: the id of the part that glows in the accent colour */
    accentRegion?: string;
  };
};

export const domainLabels: Record<ProjectDomain, string> = {
  agents: "Agents",
  vision: "Vision",
  rag: "RAG",
  data: "Data",
};

export const projects: Project[] = [
  {
    slug: "subspacead",
    name: "SubspaceAD",
    oneLine: "Training-free few-shot anomaly detection with DINOv2 subspace modelling.",
    year: 2026,
    domain: "vision",
    summary:
      "A from-scratch reproduction of the SubspaceAD paper on MVTec-AD and VisA, for k in {1, 2, 4} shots across 5 seeds, with the paper's ablations and a web demo.",
    // From results/results.json in the SubspaceAD repo (mean over 5 seeds).
    metrics: [
      {
        label: "MVTec-AD image AUROC, 4-shot",
        value: "97.4",
        compare: {
          scale: [90, 100],
          from: { label: "Paper", value: 98, text: "98.0" },
          to: { label: "This repo", value: 97.4 },
        },
      },
      {
        label: "VisA image AUROC, 4-shot",
        value: "94.0",
        compare: {
          scale: [90, 100],
          from: { label: "Paper", value: 94.7, text: "94.7" },
          to: { label: "This repo", value: 94 },
        },
      },
      {
        label: "MVTec-AD pixel AUROC, 4-shot",
        value: "97.9",
        compare: {
          scale: [90, 100],
          from: { label: "Paper", value: 97.9, text: "97.9" },
          to: { label: "This repo", value: 97.9 },
        },
      },
      { label: "Points below the paper, image AUROC", value: "0.6 to 1.4" },
    ],
    stack: ["Python", "PyTorch", "DINOv2", "FastAPI", "Next.js"],
    links: {
      repo: "https://github.com/Chinmoy-04/Subspacead",
      demo: "https://subspacead.vercel.app",
      paper: "https://arxiv.org/abs/2602.23013",
    },
    // Screenshot of subspacead.vercel.app/results, 26 Dec 2026.
    image: {
      file: "subspacead.webp",
      alt: "SubspaceAD results page: a dot plot of the reproduction against the paper, image AUROC for MVTec-AD and VisA at 1, 2 and 4 shots.",
    },
    hero: {
      emblem: { kind: "shape", id: "hex-nut" },
    },
  },
  {
    slug: "shopcrew",
    name: "ShopCrew",
    oneLine:
      "Agents that refund customers and pay suppliers through PayPal, with every decision reviewed in a control room.",
    year: 2026,
    domain: "agents",
    role: "Solo build",
    summary:
      "Agents run a one-person shop: refunds go through the PayPal Agent Toolkit and supplier payments through PayPal Payouts. Each decision lands in a live AG Grid control room where the owner can approve, edit or roll it back. Built for the PayPal AI Hackathon.",
    stack: ["TypeScript", "Node.js", "Fastify", "React", "AG Grid", "PayPal Agent Toolkit"],
    links: {
      repo: "https://github.com/Chinmoy-04/ShopCrew-PayPal",
      demo: "https://shopcrew.onrender.com",
    },
    // Screenshot of shopcrew.onrender.com/control (simulated shop data), 26 Dec 2026.
    image: {
      file: "shopcrew.webp",
      alt: "ShopCrew control room: a grid of agent decisions with verdict, amount, confidence, and approve, reject and rollback buttons.",
    },
    hero: {
      emblem: { kind: "shape", id: "agent-graph" },
    },
  },
  {
    slug: "paintops",
    name: "PaintOps",
    oneLine: "Agentic investigation of quality deviations in an automotive paint shop.",
    year: 2026,
    domain: "agents",
    summary:
      "Investigates synthetic paint-shop quality events with a multi-agent LangGraph system. Parallel specialists (environment, equipment, process) use real tool calls over plant data and hybrid RAG over SOPs. Every run streams live to a React control room, and an investigation ends in an action ticket only after a human approves it.",
    // Figures supplied by the owner on 19 Dec 2026: 40 synthetic labelled cases.
    // What each recall is compared with: evaluation/RETRIEVAL.md in the PaintOps repo.
    metrics: [
      { label: "Routing accuracy, 40 synthetic cases", value: "100%" },
      {
        label: "SOP Recall@3",
        value: "82%",
        compare: {
          scale: [0, 100],
          from: { label: "Vectors only", value: 58, text: "58%" },
          to: { label: "Hybrid + rerank", value: 82 },
        },
      },
      {
        label: "Multi-hop recall",
        value: "100%",
        compare: {
          scale: [0, 100],
          from: { label: "Plain retrieval", value: 62, text: "62%" },
          to: { label: "Knowledge graph", value: 100 },
        },
      },
      { label: "Tickets without approval", value: "0" },
    ],
    stack: [
      "Python",
      "LangGraph",
      "LlamaIndex",
      "Chroma",
      "vLLM (Qwen2.5 3B)",
      "FastAPI",
      "PostgreSQL",
      "React + TypeScript",
      "n8n",
      "A2A / Microsoft Agent Framework",
      "Langfuse",
      "Prometheus / Grafana",
      "Docker",
      "Three.js",
    ],
    links: { repo: "https://github.com/Chinmoy-04/paintops" },
    // Frame of docs/demo.gif, shown in the repo README.
    image: {
      file: "paintops.webp",
      alt: "PaintOps 3D paint shop view: car bodies on a line in front of booth 03, captioned: the same defect keeps coming back in Booth 03.",
    },
    hero: {
      emblem: { kind: "shape", id: "spray-gun" },
    },
  },
  {
    slug: "rag-eval-engine",
    name: "RAG Eval Engine",
    oneLine:
      "Ingest documents, generate synthetic Q&A, score RAG pipelines with Ragas, and compare runs.",
    year: 2026,
    domain: "rag",
    summary:
      "A production-style evaluation engine for retrieval pipelines: document ingestion, synthetic question generation, Ragas scoring, and a dashboard for comparing configurations.",
    // From run 5 in data/rag_eval.db: 20 curated questions (written without an LLM), all seven pipelines.
    // The comparisons are the run's baseline and hybrid_plus averages.
    metrics: [
      { label: "Pipelines compared", value: "7" },
      {
        label: "Context recall",
        value: "0.91",
        compare: {
          scale: [0, 1],
          from: { label: "Baseline", value: 0.73, text: "0.73" },
          to: { label: "Hybrid+", value: 0.91 },
        },
      },
      {
        label: "Faithfulness",
        value: "0.64",
        compare: {
          scale: [0, 1],
          from: { label: "Baseline", value: 0.55, text: "0.55" },
          to: { label: "Hybrid+", value: 0.64 },
        },
      },
      { label: "Curated test questions, 86-doc corpus", value: "20" },
    ],
    stack: [
      "Python",
      "FastAPI",
      "LlamaIndex",
      "Chroma",
      "BM25",
      "Ragas",
      "Ollama (Llama 3.1 8B judge)",
      "LiteLLM",
      "SQLite",
      "React",
    ],
    links: {
      repo: "https://github.com/Chinmoy-04/Rag-eval-engine",
      demo: "https://rag-eval-engine.vercel.app",
    },
    // Screenshot of the Compare page on rag-eval-engine.vercel.app, 26 Dec 2026.
    image: {
      file: "rag-eval-engine.webp",
      alt: "RAG Eval Engine compare page: a radar chart of faithfulness, relevancy, precision and recall for seven retrieval pipelines.",
    },
    hero: {
      emblem: { kind: "shape", id: "score-radar" },
    },
  },
  {
    slug: "air-gesture-controller",
    name: "Air Gesture Controller",
    oneLine:
      "Touchless hand-gesture control running YOLO11n on a Raspberry Pi 5 camera's neural processor.",
    year: 2026,
    domain: "vision",
    summary:
      "A real-time gesture controller using YOLO11n on the Sony IMX500 NPU of a Raspberry Pi 5. Controls presentations, media, the cursor and the desktop from the camera alone.",
    // From the repo README on GitHub (checked 21 Nov 2026).
    metrics: [
      { label: "Gestures", value: "6" },
      { label: "On-device frame rate", value: "15 FPS" },
      { label: "Precision", value: "95.9%" },
      { label: "mAP50", value: "98.1%" },
    ],
    stack: ["Python", "Ultralytics YOLO11n", "Sony IMX500", "Raspberry Pi 5"],
    links: { repo: "https://github.com/Chinmoy-04/air-gesture-controller" },
    hero: {
      emblem: { kind: "shape", id: "open-hand" },
    },
  },
  {
    slug: "lightrag-local",
    name: "LightRAG Local",
    oneLine:
      "The LightRAG graph-RAG paper reproduced on an 8 GB laptop GPU, with four retrieval modes compared side by side.",
    year: 2026,
    domain: "rag",
    summary:
      "A local reproduction of the LightRAG paper on native Windows. An 8B model on Ollama builds a knowledge graph from about 30 recent arXiv papers on RAG, and a React UI lets you chat in each retrieval mode, explore the graph and compare the modes with an LLM judge. It is a research tool for seeing where a small local setup falls short of the paper.",
    highlights: [
      "Four query modes (naive, local, global, hybrid) compared on one prompt, scored 1 to 10 on the paper's axes: comprehensiveness, diversity and empowerment.",
      "Resumable indexing with a run lock and an LLM cache, tuned for 8 GB of VRAM; a full index took about 20 to 25 hours.",
      "Honest finding: naive RAG beat the graph modes on this corpus, most likely because an 8B model extracted the graph.",
      "Answering and extraction models are configured separately, so a cloud model can answer while the graph is built locally.",
    ],
    metrics: [
      { label: "Graph", value: "6.5k nodes, 6.9k edges" },
      { label: "Corpus", value: "~30 arXiv papers" },
      { label: "Global query", value: "26 min to 4 s" },
      { label: "GPU", value: "8 GB VRAM" },
    ],
    stack: ["Python", "LightRAG", "Ollama", "Llama 3.1 8B", "NetworkX", "FastAPI", "React"],
    links: {
      repo: "https://github.com/Chinmoy-04/lightrag-local",
      paper: "https://arxiv.org/abs/2410.05779",
    },
    // Cropped from demo/brag.jpg, shown in the repo README.
    image: {
      file: "lightrag-local.webp",
      alt: "LightRAG Local chat screen: retrieval mode buttons for naive, local, global and hybrid beside a list of example questions.",
    },
    hero: {
      emblem: { kind: "shape", id: "knowledge-graph" },
    },
  },
  {
    slug: "german-air",
    name: "German Air",
    oneLine:
      "NO2 and PM10 air pollution against respiratory mortality across Germany's 16 states, 2019 to 2023.",
    year: 2026,
    domain: "data",
    role: "Course project, team of three",
    summary:
      "An analysis of air pollution versus age-standardised respiratory mortality for all 16 German states, done in R notebooks and presented in an interactive Next.js dashboard.",
    // From german-air.vercel.app (checked 21 Nov 2026): Pearson r over 16 states x 5 years.
    metrics: [
      {
        label: "NO₂ vs respiratory mortality, Pearson r",
        value: "+0.31",
        compare: {
          scale: [-1, 1],
          from: { label: "Crude rates", value: -0.29, text: "−0.29" },
          to: { label: "Age-standardised", value: 0.31 },
        },
      },
      { label: "States × years", value: "16 × 5" },
    ],
    stack: ["R", "tidyverse", "Next.js", "TypeScript"],
    links: {
      repo: "https://github.com/Chinmoy-04/German-air",
      demo: "https://german-air.vercel.app",
    },
    // Screenshot of german-air.vercel.app/explore, 26 Dec 2026.
    image: {
      file: "german-air.webp",
      alt: "German Air dashboard: averages for NO2, PM10 and mortality above a 2019 to 2023 trend chart and a station type ring chart.",
    },
    hero: {
      emblem: { kind: "shape", id: "germany" },
    },
  },
  {
    slug: "bottle-inspection",
    name: "Industrial Bottle Inspection",
    oneLine:
      "Reusable or not: a bottle classifier for returnable-bottle lines, built for the 1st Krones Vision AI Challenge on Kaggle.",
    year: 2026,
    domain: "vision",
    summary:
      "A binary classifier that decides whether a bottle on a conveyor is reusable. Each frame is cropped to the bottle's annotated region, then scored by an ensemble of two backbones, with the decision threshold tuned for F1 rather than fixed at 0.5.",
    highlights: [
      "ConvNeXt-Large and EfficientNetV2-M trained over stratified folds with EMA, MixUp/CutMix and a soft-target focal loss.",
      "Out-of-fold probabilities set the ensemble threshold; inference averages 12 TTA views across every checkpoint.",
      "Fit to Kaggle's 12-hour GPU budget for training, inference and ONNX export, with pause and resume for long local runs.",
    ],
    // The repo ships code only; no leaderboard or validation scores are published.
    stack: ["Python", "PyTorch", "timm", "ConvNeXt", "EfficientNetV2", "ONNX", "Ultralytics YOLO"],
    links: { repo: "https://github.com/Chinmoy-04/Industrial-Bottle-Inspection-System-Binary-" },
    // To switch its chapter on, uncomment this once shapes/bottle.ts is real:
    // hero: { emblem: { kind: "shape", id: "bottle" } },
  },
];

/** Projects that get a hero chapter, in order. */
export const heroProjects = projects.filter((p) => p.hero);
