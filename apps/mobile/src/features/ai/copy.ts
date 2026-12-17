import type { AiFailure, SummaryContent } from '@mind/core';

export function aiErrorCopy(error: AiFailure): { title: string; body: string } {
  switch (error.code) {
    case 'transcript_unavailable':
      return { title: 'Transcrição indisponível', body: error.message };
    case 'provider_not_configured':
      return {
        title: 'Provedor de IA não configurado',
        body: `${error.message} O app continua funcionando em modo local extrativo quando há transcrição.`,
      };
    case 'rate_limited':
      return { title: 'Muitas solicitações', body: 'Espere alguns instantes e tente de novo.' };
    case 'invalid_model_output':
      return { title: 'Resposta inválida', body: 'O modelo devolveu algo fora do formato esperado. Tente novamente.' };
    case 'content_blocked':
      return { title: 'Conteúdo bloqueado', body: 'O provedor recusou processar este conteúdo.' };
    case 'budget_exceeded':
      return { title: 'Orçamento de IA esgotado', body: 'O limite de uso configurado no servidor foi atingido.' };
    default:
      return { title: 'Falha no Mind AI', body: error.message };
  }
}

export function summaryAsText(content: SummaryContent): string {
  const lines: string[] = [];
  lines.push(`Ideia central: ${content.centralIdea}`, '', `Resumo: ${content.overview}`);
  if (content.keyPoints.length) lines.push('', 'Pontos-chave:', ...content.keyPoints.map((point) => `• ${point}`));
  if (content.concepts.length) lines.push('', `Conceitos: ${content.concepts.join(', ')}`);
  if (content.arguments.length) lines.push('', 'Argumentos:', ...content.arguments.map((item) => `• ${item}`));
  if (content.examples.length) lines.push('', 'Exemplos:', ...content.examples.map((item) => `• ${item}`));
  if (content.conclusion) lines.push('', `Conclusão: ${content.conclusion}`);
  if (content.timestamps.length) {
    lines.push('', 'Momentos:', ...content.timestamps.map((item) => `• ${Math.floor(item.seconds / 60)}:${String(item.seconds % 60).padStart(2, '0')} ${item.label}`));
  }
  return lines.join('\n');
}

export const SUMMARY_MODE_LABELS: Record<string, string> = {
  short: 'Curto',
  detailed: 'Detalhado',
  beginner: 'Iniciante',
  deep: 'Aprofundado',
};
