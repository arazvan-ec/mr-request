#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool,
} from "@modelcontextprotocol/sdk/types.js";

// GitLab API configuration
const GITLAB_TOKEN = process.env.GITLAB_TOKEN || "";
const GITLAB_URL = process.env.GITLAB_URL || "https://gitlab.com";
const API_BASE = `${GITLAB_URL}/api/v4`;

// Types
interface GitLabMR {
  id: number;
  iid: number;
  title: string;
  description: string;
  state: string;
  source_branch: string;
  target_branch: string;
  author: { username: string; name: string };
  web_url: string;
  created_at: string;
  updated_at: string;
}

interface GitLabDiscussion {
  id: string;
  individual_note: boolean;
  notes: GitLabNote[];
}

interface GitLabNote {
  id: number;
  body: string;
  author: { username: string; name: string };
  created_at: string;
  updated_at: string;
  resolvable: boolean;
  resolved: boolean;
  position?: {
    new_path: string;
    new_line: number;
    old_path?: string;
    old_line?: number;
  };
}

interface GitLabDiff {
  old_path: string;
  new_path: string;
  diff: string;
  new_file: boolean;
  renamed_file: boolean;
  deleted_file: boolean;
}

// HTTP helper for GitLab API
async function gitlabFetch<T>(endpoint: string): Promise<T> {
  const url = `${API_BASE}${endpoint}`;
  const response = await fetch(url, {
    headers: {
      "PRIVATE-TOKEN": GITLAB_TOKEN,
      "Content-Type": "application/json",
    },
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `GitLab API error: ${response.status} ${response.statusText} - ${errorText}`
    );
  }

  return response.json() as Promise<T>;
}

// Tool implementations
async function findMRByBranch(
  projectId: string,
  sourceBranch: string
): Promise<GitLabMR | null> {
  const encodedProjectId = encodeURIComponent(projectId);
  const encodedBranch = encodeURIComponent(sourceBranch);

  const mrs = await gitlabFetch<GitLabMR[]>(
    `/projects/${encodedProjectId}/merge_requests?source_branch=${encodedBranch}&state=opened`
  );

  if (mrs.length === 0) {
    // Try all states if no open MR found
    const allMrs = await gitlabFetch<GitLabMR[]>(
      `/projects/${encodedProjectId}/merge_requests?source_branch=${encodedBranch}`
    );
    return allMrs.length > 0 ? allMrs[0] : null;
  }

  return mrs[0];
}

async function getMRDiscussions(
  projectId: string,
  mrIid: number
): Promise<GitLabDiscussion[]> {
  const encodedProjectId = encodeURIComponent(projectId);
  return gitlabFetch<GitLabDiscussion[]>(
    `/projects/${encodedProjectId}/merge_requests/${mrIid}/discussions`
  );
}

async function getMRDiffs(
  projectId: string,
  mrIid: number
): Promise<GitLabDiff[]> {
  const encodedProjectId = encodeURIComponent(projectId);
  const response = await gitlabFetch<{ diffs: GitLabDiff[] }>(
    `/projects/${encodedProjectId}/merge_requests/${mrIid}/changes`
  );
  return response.diffs;
}

async function getMRDetails(
  projectId: string,
  mrIid: number
): Promise<GitLabMR> {
  const encodedProjectId = encodeURIComponent(projectId);
  return gitlabFetch<GitLabMR>(
    `/projects/${encodedProjectId}/merge_requests/${mrIid}`
  );
}

async function listProjectMRs(
  projectId: string,
  state: string = "opened"
): Promise<GitLabMR[]> {
  const encodedProjectId = encodeURIComponent(projectId);
  return gitlabFetch<GitLabMR[]>(
    `/projects/${encodedProjectId}/merge_requests?state=${state}&per_page=20`
  );
}

// Define tools
const tools: Tool[] = [
  {
    name: "gitlab_find_mr_by_branch",
    description:
      "Find a GitLab Merge Request by source branch name. Returns the MR details if found.",
    inputSchema: {
      type: "object" as const,
      properties: {
        project_id: {
          type: "string",
          description:
            "GitLab project ID or path (e.g., 'group/project' or '12345')",
        },
        source_branch: {
          type: "string",
          description: "Source branch name to search for",
        },
      },
      required: ["project_id", "source_branch"],
    },
  },
  {
    name: "gitlab_get_mr_discussions",
    description:
      "Get all discussions (comments) from a GitLab Merge Request. Returns threaded discussions with notes.",
    inputSchema: {
      type: "object" as const,
      properties: {
        project_id: {
          type: "string",
          description:
            "GitLab project ID or path (e.g., 'group/project' or '12345')",
        },
        mr_iid: {
          type: "number",
          description: "Merge Request internal ID (iid)",
        },
      },
      required: ["project_id", "mr_iid"],
    },
  },
  {
    name: "gitlab_get_mr_diffs",
    description:
      "Get the diff/changes from a GitLab Merge Request. Returns all file changes.",
    inputSchema: {
      type: "object" as const,
      properties: {
        project_id: {
          type: "string",
          description:
            "GitLab project ID or path (e.g., 'group/project' or '12345')",
        },
        mr_iid: {
          type: "number",
          description: "Merge Request internal ID (iid)",
        },
      },
      required: ["project_id", "mr_iid"],
    },
  },
  {
    name: "gitlab_get_mr_details",
    description:
      "Get detailed information about a specific GitLab Merge Request.",
    inputSchema: {
      type: "object" as const,
      properties: {
        project_id: {
          type: "string",
          description:
            "GitLab project ID or path (e.g., 'group/project' or '12345')",
        },
        mr_iid: {
          type: "number",
          description: "Merge Request internal ID (iid)",
        },
      },
      required: ["project_id", "mr_iid"],
    },
  },
  {
    name: "gitlab_list_project_mrs",
    description:
      "List Merge Requests for a GitLab project. Can filter by state.",
    inputSchema: {
      type: "object" as const,
      properties: {
        project_id: {
          type: "string",
          description:
            "GitLab project ID or path (e.g., 'group/project' or '12345')",
        },
        state: {
          type: "string",
          description:
            "MR state filter: opened, closed, merged, or all (default: opened)",
          enum: ["opened", "closed", "merged", "all"],
        },
      },
      required: ["project_id"],
    },
  },
];

// Create and configure server
const server = new Server(
  {
    name: "mcp-gitlab",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// Handle list tools request
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return { tools };
});

// Handle tool calls
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case "gitlab_find_mr_by_branch": {
        const { project_id, source_branch } = args as {
          project_id: string;
          source_branch: string;
        };
        const mr = await findMRByBranch(project_id, source_branch);

        if (!mr) {
          return {
            content: [
              {
                type: "text" as const,
                text: JSON.stringify(
                  {
                    found: false,
                    message: `No Merge Request found for branch '${source_branch}' in project '${project_id}'`,
                  },
                  null,
                  2
                ),
              },
            ],
          };
        }

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  found: true,
                  mr: {
                    id: mr.id,
                    iid: mr.iid,
                    title: mr.title,
                    description: mr.description,
                    state: mr.state,
                    source_branch: mr.source_branch,
                    target_branch: mr.target_branch,
                    author: mr.author,
                    web_url: mr.web_url,
                    created_at: mr.created_at,
                    updated_at: mr.updated_at,
                  },
                },
                null,
                2
              ),
            },
          ],
        };
      }

      case "gitlab_get_mr_discussions": {
        const { project_id, mr_iid } = args as {
          project_id: string;
          mr_iid: number;
        };
        const discussions = await getMRDiscussions(project_id, mr_iid);

        // Transform discussions for easier analysis
        const formattedDiscussions = discussions.map((d) => ({
          id: d.id,
          is_thread: !d.individual_note,
          notes: d.notes.map((n) => ({
            id: n.id,
            author: n.author.username,
            body: n.body,
            created_at: n.created_at,
            resolvable: n.resolvable,
            resolved: n.resolved,
            position: n.position
              ? {
                  file: n.position.new_path,
                  line: n.position.new_line,
                  old_file: n.position.old_path,
                  old_line: n.position.old_line,
                }
              : null,
          })),
        }));

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  total_discussions: discussions.length,
                  discussions: formattedDiscussions,
                },
                null,
                2
              ),
            },
          ],
        };
      }

      case "gitlab_get_mr_diffs": {
        const { project_id, mr_iid } = args as {
          project_id: string;
          mr_iid: number;
        };
        const diffs = await getMRDiffs(project_id, mr_iid);

        const formattedDiffs = diffs.map((d) => ({
          old_path: d.old_path,
          new_path: d.new_path,
          new_file: d.new_file,
          renamed_file: d.renamed_file,
          deleted_file: d.deleted_file,
          diff: d.diff,
        }));

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  total_files: diffs.length,
                  changes: formattedDiffs,
                },
                null,
                2
              ),
            },
          ],
        };
      }

      case "gitlab_get_mr_details": {
        const { project_id, mr_iid } = args as {
          project_id: string;
          mr_iid: number;
        };
        const mr = await getMRDetails(project_id, mr_iid);

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  id: mr.id,
                  iid: mr.iid,
                  title: mr.title,
                  description: mr.description,
                  state: mr.state,
                  source_branch: mr.source_branch,
                  target_branch: mr.target_branch,
                  author: mr.author,
                  web_url: mr.web_url,
                  created_at: mr.created_at,
                  updated_at: mr.updated_at,
                },
                null,
                2
              ),
            },
          ],
        };
      }

      case "gitlab_list_project_mrs": {
        const { project_id, state = "opened" } = args as {
          project_id: string;
          state?: string;
        };
        const mrs = await listProjectMRs(project_id, state);

        const formattedMRs = mrs.map((mr) => ({
          iid: mr.iid,
          title: mr.title,
          state: mr.state,
          source_branch: mr.source_branch,
          target_branch: mr.target_branch,
          author: mr.author.username,
          web_url: mr.web_url,
        }));

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  total: mrs.length,
                  merge_requests: formattedMRs,
                },
                null,
                2
              ),
            },
          ],
        };
      }

      default:
        return {
          content: [
            {
              type: "text" as const,
              text: `Unknown tool: ${name}`,
            },
          ],
          isError: true,
        };
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    return {
      content: [
        {
          type: "text" as const,
          text: `Error executing ${name}: ${errorMessage}`,
        },
      ],
      isError: true,
    };
  }
});

// Start the server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("GitLab MCP Server running on stdio");
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
