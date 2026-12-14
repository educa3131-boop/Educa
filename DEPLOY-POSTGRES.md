# EDUCA — backend PostgreSQL / Supabase

## Estado
- Projeto Supabase: EDUCA, ref `hzxsnydjmizifcnboxrw`.
- Site: https://educa-mz.vercel.app
- Backend totalmente assíncrono com `pg`; não depende de better-sqlite3.
- TLS com verificação do certificado e CA pública do Supabase incluída em server/certs.
- Pooler transacional, porta 6543; pool de até 4 ligações por instância.
- As escritas HTTP são transacionais; resposta JSON enviada só após COMMIT. Advisory lock serializa escritas entre instâncias para preservar as validações de reservas e carteiras. Isto limita o débito de escrita; para grande volume, substituir por locks por entidade e restrições adicionais.
- RLS mantém bloqueados anon e authenticated. Apenas o login de backend tem políticas de acesso às tabelas EDUCA; sem superuser, bypassrls, criação de roles ou bases.

## Variáveis privadas
DATABASE_URL é obrigatória no servidor. Usar uma conta de aplicação, não a conta postgres principal. Guardar como Sensitive no Vercel. Não usar VITE_DATABASE_URL.
APP_URL=https://educa-mz.vercel.app
COOKIE_SECURE=true
EXPOSE_DEV_LINKS=false em produção.

## Base de dados nova
Aplicar a migração SQL com uma conta de gestão. Criar um login de backend e conceder USAGE no esquema, SELECT/INSERT/UPDATE/DELETE nas tabelas e políticas RLS específicas para esse login. Guardar a ligação em DATABASE_URL. Executar `ADMIN_PASSWORD=<segredo> npm run db:seed` uma única vez. O seed é idempotente e não muda passwords de contas existentes. Nunca colocar a password no repositório.

`ADMIN_PASSWORD` só é usada pelo seed, não dá acesso alternativo ao login da aplicação.

## Testes
`npm run build`
`BASE_URL=http://127.0.0.1:3001 node tests/smoke.mjs` (ADMIN_PASSWORD no ambiente, servidor local apontado a uma base de teste).
`node tests/navigation-responsive.mjs` usa API simulada para a interface e requer Vite na porta 5173.

## Limitações ainda existentes
- Contas e dados do SQLite anterior não são migrados automaticamente.
- Não são criados dados de demonstração automaticamente.
- Email real depende de RESEND_API_KEY e MAIL_FROM válidos. Não expor links de recuperação/verificação em produção. Sem email, um administrador pode usar Utilizadores → Validar conta, com atestado explícito e nota de auditoria, após verificar a identidade e o contacto por um canal independente.
- ePay ainda não integrada: pagamentos continuam a ser confirmados manualmente. Não ativar cobranças reais com credenciais expostas.
- Salas Jitsi públicas não equivalem a autenticação JaaS.

## Segurança
Credenciais expostas em conversas devem ser revogadas. O backend usa um login exclusivo novo para não depender da password postgres exposta. A password principal do Supabase deve ser alterada pelo proprietário.
