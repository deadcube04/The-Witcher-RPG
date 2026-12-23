FROM quay.io/keycloak/keycloak:26.5.6@sha256:8d44614c74798322c4e07fbe0ecb15cfbb5879d69b484628555f58ade06f0d8c
COPY infra/keycloak/rpg-manager-realm.json /opt/keycloak/data/import/rpg-manager-realm.json
COPY infra/keycloak/nexus/ /opt/keycloak/themes/nexus/
COPY frontend/src/assets/archive/archive-hero.webp /opt/keycloak/themes/nexus/login/resources/img/archive.webp
COPY frontend/src/assets/fonts /opt/keycloak/themes/nexus/login/resources/fonts
