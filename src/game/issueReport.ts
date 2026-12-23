import { Language, ResolutionPreset } from './settings';
import type { DesktopSystemInfo } from '../types/desktop';

export const GITHUB_REPO_URL = 'https://github.com/alvaromartinzabala-ing/Neon-Crypt';
export const GITHUB_NEW_ISSUE_URL = `${GITHUB_REPO_URL}/issues/new`;

export type IssueCategory = 'bug' | 'balance' | 'controls' | 'performance' | 'other';

export interface IssueReportInput {
  category: IssueCategory;
  summary: string;
  steps: string;
  appVersion: string;
  environmentLabel: string;
  resolution: ResolutionPreset;
  viewportSize: string;
  language: Language;
  fpsLimit: number;
  particleIntensity: string;
}

export function getAppVersion(): string {
  return typeof __APP_VERSION__ === 'string' && __APP_VERSION__.length > 0
    ? __APP_VERSION__
    : '1.2.1';
}

export function isDesktopApp(
  win: { neonCryptDesktop?: { isDesktop?: boolean } } | undefined =
    typeof window !== 'undefined' ? window : undefined
): boolean {
  return win?.neonCryptDesktop?.isDesktop === true;
}

export function formatEnvironmentLabel(
  desktopInfo?: DesktopSystemInfo | null,
  nav?: { userAgent?: string; platform?: string }
): string {
  if (desktopInfo) {
    return `Desktop (${desktopInfo.platform}/${desktopInfo.arch}, Electron ${desktopInfo.electronVersion})`;
  }
  const platform = nav?.platform?.trim() || 'Browser';
  const uaSnippet = nav?.userAgent ? nav.userAgent.slice(0, 90) : '';
  return uaSnippet ? `Web (${platform} - ${uaSnippet})` : `Web (${platform})`;
}

const CATEGORY_TAGS: Record<IssueCategory, { labelEs: string; labelEn: string; ghLabel: string }> = {
  bug: { labelEs: 'Error / Bug', labelEn: 'Bug', ghLabel: 'bug' },
  balance: { labelEs: 'Balance', labelEn: 'Balance', ghLabel: 'balance' },
  controls: { labelEs: 'Controles / UI', labelEn: 'Controls / UI', ghLabel: 'ui' },
  performance: { labelEs: 'Rendimiento / FPS', labelEn: 'Performance / FPS', ghLabel: 'performance' },
  other: { labelEs: 'Otro', labelEn: 'Other', ghLabel: 'question' },
};

export function buildGitHubIssueUrl(input: IssueReportInput): string {
  const cleanSummary = input.summary.trim().slice(0, 120) || 'Issue report';
  const cleanSteps = input.steps.trim().slice(0, 1200) || (input.language === 'es' ? 'N/A' : 'N/A');
  const tagInfo = CATEGORY_TAGS[input.category];
  const categoryText = input.language === 'es' ? tagInfo.labelEs : tagInfo.labelEn;

  const title = `[${categoryText}] ${cleanSummary}`;
  const body = [
    `### ${input.language === 'es' ? 'Descripción' : 'Description'}`,
    cleanSummary,
    '',
    `### ${input.language === 'es' ? 'Pasos para reproducir' : 'Steps to reproduce'}`,
    cleanSteps,
    '',
    `### ${input.language === 'es' ? 'Datos del sistema' : 'System Info'}`,
    `- **App Version:** ${input.appVersion}`,
    `- **Environment:** ${input.environmentLabel}`,
    `- **Resolution Preset:** ${input.resolution} (${input.viewportSize})`,
    `- **Language:** ${input.language}`,
    `- **FPS Limit:** ${input.fpsLimit === 0 ? 'Unlimited' : input.fpsLimit}`,
    `- **Particles:** ${input.particleIntensity}`,
  ].join('\n');

  const params = new URLSearchParams({
    title,
    body,
    labels: tagInfo.ghLabel,
  });
  return `${GITHUB_NEW_ISSUE_URL}?${params.toString()}`;
}
