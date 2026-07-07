import OpenAI from "openai";

export type MimoConfig = {
  baseURL: string;
  apiKey: string;
  model: string;
};

export type SummaryInput = {
  pageTitle: string;
  issueTitles: string[];
  evidence: string[];
};

export type ChatInput = {
  pageTitle: string;
  question: string;
  evidence: string[];
};

export type LlmClient = {
  generateExecutiveSummary(input: SummaryInput): Promise<string>;
  answerQuestion(input: ChatInput): Promise<string>;
};

type ChatCompletionRequest = {
  model: string;
  messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[];
  temperature: number;
};

type ChatCompletionResult = {
  choices: Array<{
    message: {
      content?: string | null;
    };
  }>;
};

export type MimoOpenAIClient = {
  chat: {
    completions: {
      create(request: ChatCompletionRequest): Promise<ChatCompletionResult>;
    };
  };
};

export type MimoLlmClientOptions = {
  openAI?: MimoOpenAIClient;
};

export function readMimoConfig(env: NodeJS.ProcessEnv): MimoConfig | null {
  const baseURL = env.MIMO_BASE_URL;
  const apiKey = env.MIMO_API_KEY;
  const model = env.MIMO_MODEL;

  if (!baseURL || !apiKey || !model) return null;

  return { baseURL, apiKey, model };
}

export function createMimoLlmClient(env: NodeJS.ProcessEnv = process.env, options?: MimoLlmClientOptions): LlmClient {
  const config = readMimoConfig(env);
  if (!config) return createDisabledLlmClient();

  const client =
    options?.openAI ??
    new OpenAI({
      apiKey: config.apiKey,
      baseURL: config.baseURL
    });

  return {
    async generateExecutiveSummary(input) {
      const text = await createChatText(client, config.model, [
        {
          role: "system",
          content: "你是前端加载性能分析助手。只基于给定证据生成中文管理层摘要，不要声称读取了源码。"
        },
        {
          role: "user",
          content: JSON.stringify({
            task: "生成 1 段管理层摘要，说明页面慢在哪里、影响和优先级。",
            pageTitle: input.pageTitle,
            issueTitles: input.issueTitles,
            evidence: input.evidence
          })
        }
      ]);
      return text;
    },

    async answerQuestion(input) {
      const text = await createChatText(client, config.model, [
        {
          role: "system",
          content: "你是前端加载性能诊断助手。只能基于给定证据回答；证据不足时说本次采集无法确认。"
        },
        {
          role: "user",
          content: JSON.stringify({
            question: input.question,
            pageTitle: input.pageTitle,
            evidence: input.evidence
          })
        }
      ]);
      return text;
    }
  };
}

function createDisabledLlmClient(): LlmClient {
  return {
    async generateExecutiveSummary(input) {
      const firstIssue = input.issueTitles[0] ?? "当前预算内未发现高优先级问题";
      return `${input.pageTitle} 的智能解读暂不可用。基于规则分析，当前最值得关注的是「${firstIssue}」。`;
    },
    async answerQuestion(input) {
      return `智能追问暂不可用。基于本次规则证据回答「${input.question}」：${input.evidence.join(" ") || "本次采集无法确认更多原因。"}`;
    }
  };
}

async function createChatText(
  client: MimoOpenAIClient,
  model: string,
  messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[]
): Promise<string> {
  const completion = await client.chat.completions.create({
    model,
    messages,
    temperature: 0.2
  });

  return completion.choices[0]?.message.content?.trim() || "本次模型没有返回可用内容。";
}
