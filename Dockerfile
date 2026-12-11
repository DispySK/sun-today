FROM node:24-alpine AS web
WORKDIR /web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
RUN npm run build

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS api
WORKDIR /src
COPY api/SunToday.Api.csproj api/
RUN dotnet restore api
COPY api/ api/
RUN dotnet publish api -c Release -o /out --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=api /out ./
COPY --from=web /web/dist ./wwwroot
COPY tiles ./tiles
COPY ground ./ground
ENV ASPNETCORE_HTTP_PORTS=8080 \
    TilesFolder=/app/tiles \
    GroundFolder=/app/ground \
    BehindProxy=true
USER $APP_UID
EXPOSE 8080
ENTRYPOINT ["dotnet", "SunToday.Api.dll"]
