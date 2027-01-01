// Etapa 1 da fundação multi-tenant (invisível): só existe o tenant do
// Yves, o nº 1 (criado pela migration 0003). O filtro por tenant_id já
// nasce em TODA consulta ao D1 e todo insert grava o tenant explicitamente,
// para nenhuma consulta precisar ser revisitada quando o segundo tenant
// existir — aí este valor fixo vira o tenant da sessão/cardápio.
// Nada muda para quem usa: comportamento idêntico ao de antes da etapa 1.
export const TENANT_PADRAO = '1'
