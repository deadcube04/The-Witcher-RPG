-- +goose Up
ALTER TABLE public.users ALTER COLUMN password_hash DROP NOT NULL;
CREATE TABLE public.user_identities (
  user_id uuid PRIMARY KEY REFERENCES public.users(id),
  issuer text NOT NULL, subject text NOT NULL, UNIQUE(issuer,subject)
);
CREATE TABLE public.auth_sessions (
  digest bytea PRIMARY KEY, user_id uuid NOT NULL REFERENCES public.users(id),
  sid text NOT NULL, tokens bytea NOT NULL, refresh_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(), touched_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);
CREATE INDEX auth_sessions_user ON public.auth_sessions(user_id) WHERE revoked_at IS NULL;
CREATE INDEX auth_sessions_sid ON public.auth_sessions(sid) WHERE revoked_at IS NULL;
CREATE TABLE public.logout_events(jti text PRIMARY KEY, received_at timestamptz DEFAULT now());
CREATE TABLE public.features (
  code text PRIMARY KEY, name text NOT NULL, description text NOT NULL, routes text NOT NULL,
  configurable boolean NOT NULL, initial boolean NOT NULL, requires text REFERENCES public.features(code)
);
INSERT INTO public.features VALUES
('basic','Configurações essenciais','Início, perfil e aparência','/ · /settings/profile · /settings/appearance',false,true,NULL),
('encyclopedia','Enciclopédia','Consultar regras e referências','/encyclopedia',true,true,NULL),
('bestiary','Bestiário','Consultar criaturas e ameaças','/bestiary',true,true,NULL),
('sheets','Fichas avulsas','Criar, editar e excluir fichas próprias','/characters',true,true,NULL),
('linked','Fichas em campanha','Consultar e editar suas fichas vinculadas','/characters',true,true,NULL),
('campaigns','Campanhas','Criar e gerenciar as próprias mesas','/campaigns',true,false,NULL),
('master','Painel do mestre','Gerenciar fichas nas próprias campanhas','/campaigns/:id/character-sheets',true,false,'campaigns'),
('combat','Combate','Conduzir encontros da campanha','/combats',true,false,'master'),
('homebrew','Homebrew','Cadastrar conteúdo personalizado','/ordem/homebrew',true,false,NULL),
('import','Importação','Importar dados locais','/local-import',true,false,'sheets'),
('admin','Administração','Usuários, fichas, permissões, suplementos e erros','/admin',false,false,NULL);
CREATE TABLE public.role_permissions (
 role text NOT NULL CHECK(role='USER'), code text NOT NULL REFERENCES public.features(code),
 enabled boolean NOT NULL, PRIMARY KEY(role,code)
);
INSERT INTO public.role_permissions SELECT 'USER',code,initial FROM public.features WHERE configurable;
CREATE TABLE public.audit_logs (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, actor uuid REFERENCES public.users(id),
 event text NOT NULL, target text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
-- +goose Down
ALTER TABLE public.users ALTER COLUMN password_hash SET NOT NULL;
DROP TABLE public.audit_logs,public.logout_events,public.role_permissions,public.features,public.auth_sessions,public.user_identities;
