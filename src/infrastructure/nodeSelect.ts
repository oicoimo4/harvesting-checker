import { NODE_HEALTH_TIMEOUT_MS } from '@/config/constants';

/**
 * Symbol REST ノードの /node/health レスポンス型。
 * 正常時: { status: { apiNode: "up", db: "up" } }
 */
interface NodeHealthResponse {
  status?: {
    apiNode?: string;
    db?: string;
  };
}

/**
 * http:// URL が渡された場合のエラー。
 * HTTPS ホスティングから HTTP ノードへの Mixed Content はブラウザにブロックされるため
 * 早期に検出して明確なエラーメッセージを返す。
 */
export class MixedContentError extends Error {
  constructor(url: string) {
    super(
      `Mixed Content: "${url}" は http:// (または ws://) です。` +
      'ブラウザのセキュリティポリシーによりブロックされます。' +
      'https:// または wss:// を使用してください。',
    );
    this.name = 'MixedContentError';
  }
}

/**
 * URL が https:// / wss:// 以外（http://・ws://・スキーム省略・不正URL）であれば
 * MixedContentError をスローする。`new URL()` でパースして protocol を厳密に判定するため、
 * スキームを省略した相対 URL（例: "node.example.com:3001"）もすり抜けない。
 *
 * @throws {MixedContentError} URL が安全でない、またはパースできない場合
 */
export function assertHttps(url: string): void {
  let protocol: string;
  try {
    protocol = new URL(url.trim()).protocol;
  } catch {
    throw new MixedContentError(url); // 絶対URLでない/不正
  }
  if (protocol !== 'https:' && protocol !== 'wss:') {
    throw new MixedContentError(url);
  }
}

/**
 * ノード候補を順番に /node/health で確認し、最初に応答した生きているノードの URL を返す。
 * Mixed Content の URL は assertHttps によって警告として console.warn し、次の候補へスキップする。
 *
 * @param candidates  - 試すノード URL の配列（NETWORKS.nodeCandidates など）
 * @param fetchImpl   - テスト時にモックを注入するための fetch 互換関数（省略時は globalThis.fetch）
 * @param timeoutMs   - 各リクエストのタイムアウト(ms)（省略時は NODE_HEALTH_TIMEOUT_MS）
 * @returns 生存が確認できた最初のノード URL
 * @throws {Error} 全候補が失敗した場合
 */
export async function selectHealthyNode(
  candidates: string[],
  fetchImpl: typeof fetch = globalThis.fetch,
  timeoutMs: number = NODE_HEALTH_TIMEOUT_MS,
): Promise<string> {
  if (candidates.length === 0) {
    throw new Error('ノード候補が空です。config/networks.ts の nodeCandidates を確認してください。');
  }

  const errors: string[] = [];

  for (const candidate of candidates) {
    const baseUrl = candidate.replace(/\/$/, '');

    // Mixed Content チェック（警告のみ・次候補へスキップ）
    try {
      assertHttps(baseUrl);
    } catch (e) {
      console.warn((e as Error).message);
      errors.push(`${baseUrl}: Mixed Content (http/ws は使用不可)`);
      continue;
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      let res: Response;
      try {
        res = await fetchImpl(`${baseUrl}/node/health`, {
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timer);
      }

      if (!res.ok) {
        errors.push(`${baseUrl}: HTTP ${res.status}`);
        continue;
      }

      const body = (await res.json()) as NodeHealthResponse;
      const apiNode = body?.status?.apiNode;
      const db = body?.status?.db;

      if (apiNode === 'up' && db === 'up') {
        return baseUrl;
      }

      errors.push(`${baseUrl}: apiNode=${apiNode} db=${db}`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      errors.push(`${baseUrl}: ${msg}`);
    }
  }

  throw new Error(
    `利用可能なノードが見つかりませんでした。試行結果:\n${errors.map((e) => `  - ${e}`).join('\n')}`,
  );
}
