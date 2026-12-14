# Supabase EDUCA

Projeto `hzxsnydjmizifcnboxrw`. 29 tabelas com RLS. Login `educa_backend` sem privilégios de administração; acesso apenas às tabelas EDUCA. Credenciais guardadas fora do código.

Backend adaptado para PostgreSQL assíncrono. Catálogo de disciplinas e níveis preparado. Administrador criado pelo seed privado. Nenhum dado antigo do SQLite migrado.

35 testes de API passaram num servidor local ligado ao Supabase. Testes envolvem confirmação MANUAL de pagamentos, não ePay. Consultar DEPLOY-POSTGRES.md.
