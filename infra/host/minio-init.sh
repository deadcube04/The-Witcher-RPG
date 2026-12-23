#!/bin/sh
set -eu
export MC_HOST_local="http://nexusroot:$MINIO_ROOT_PASSWORD@minio:9000"
mc admin policy create local nexusapi /opt/minio-policy.json
mc admin policy create local nexusinit /opt/minio-bootstrap.json
mc admin user add local nexusinit "$MEDIA_PASSWORD"
mc admin user add local nexusapi "$S3_SECRET_KEY"
mc admin policy attach local nexusinit --user nexusinit
mc admin policy attach local nexusapi --user nexusapi
