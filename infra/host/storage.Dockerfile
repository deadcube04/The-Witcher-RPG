FROM golang:1.26.12@sha256:32e4116251cf38ec753a68834050bf4c973d3fd6678ffc02a0d932d1bcd4b0f3 AS build
RUN --mount=type=cache,target=/go/pkg/mod --mount=type=cache,target=/root/.cache/go-build CGO_ENABLED=0 go install github.com/minio/mc@v0.0.0-20251106162529-77f82e18b540
WORKDIR /src
RUN curl -fsSL -o /tmp/source.tar.gz https://codeload.github.com/minio/minio/tar.gz/7aac2a2c5b7c882e68c1ce017d8256be2feea27f && tar -xzf /tmp/source.tar.gz --strip-components=1
RUN --mount=type=cache,target=/go/pkg/mod --mount=type=cache,target=/root/.cache/go-build CGO_ENABLED=0 go build -mod=readonly -trimpath -o /go/bin/minio .
FROM alpine:3.22@sha256:49340b346798875b5592e5d420241f2f9cfba5f47e62ebb1446a1b34734e898f
COPY --from=build /go/bin/ /usr/local/bin/
COPY --from=build /src/LICENSE /licenses/minio-LICENSE
COPY infra/host/minio* /opt/
RUN mkdir /data && chown 10001:10001 /data
ENV HOME=/tmp
USER 10001:10001
CMD ["minio","server","/data","--console-address",":9001"]
