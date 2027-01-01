export const familyMigration = {
  version: "006_family_circles",
  async up(db) {
    await db.query(`
            CREATE TABLE public.families (
                id UUID PRIMARY KEY,
                name VARCHAR(100) NOT NULL,
                description VARCHAR(500) NOT NULL DEFAULT '',
                photo TEXT,
                created_at TIMESTAMPTZ NOT NULL DEFAULT now()
            );
            CREATE TABLE public.family_members (
                family_id UUID REFERENCES public.families(id) ON DELETE CASCADE,
                user_id INTEGER REFERENCES public.users(id) ON DELETE RESTRICT,
                role VARCHAR(12) NOT NULL CHECK (role IN ('OWNER','ADMIN','MEMBER','GUARDIAN','CHILD')),
                relationship VARCHAR(40) NOT NULL DEFAULT 'Other',
                joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                PRIMARY KEY (family_id,user_id)
            );
            CREATE UNIQUE INDEX family_one_owner ON public.family_members(family_id) WHERE role='OWNER';
            CREATE INDEX family_members_user ON public.family_members(user_id);
            CREATE TABLE public.family_invitations (
                id UUID PRIMARY KEY,
                family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
                created_by INTEGER NOT NULL REFERENCES public.users(id),
                token_hash CHAR(64) UNIQUE NOT NULL,
                expires_at TIMESTAMPTZ NOT NULL,
                created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                status VARCHAR(12) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','ACCEPTED','REJECTED','REVOKED')),
                decided_by INTEGER REFERENCES public.users(id),
                decided_at TIMESTAMPTZ
            );
            CREATE INDEX family_invitation_history ON public.family_invitations(family_id,created_at DESC);
            CREATE TABLE public.family_audit (
                id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
                actor_id INTEGER NOT NULL REFERENCES public.users(id),
                action VARCHAR(40) NOT NULL,
                subject_id INTEGER,
                created_at TIMESTAMPTZ NOT NULL DEFAULT now()
            );
            CREATE INDEX family_audit_history ON public.family_audit(family_id,created_at DESC);
        `);
  },
};
