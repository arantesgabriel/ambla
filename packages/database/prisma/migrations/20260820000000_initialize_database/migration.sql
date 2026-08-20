CREATE TABLE "_ambla_schema_metadata" (
    "id" SMALLINT NOT NULL DEFAULT 1,
    "initializedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "_ambla_schema_metadata_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "_ambla_schema_metadata_singleton" CHECK ("id" = 1)
);

INSERT INTO "_ambla_schema_metadata" ("id") VALUES (1);
