# Sun Today

Type your address in Deventer and see if your home gets sun today, in 3D.

## How it works

```
ONCE     3DBAG bulk files -> tools/ (Node) -> tiles/ (250 x 250 m map files)

VISIT    web/ (React)  -- address -->  api/ (C#)  --> PDOK address search
              |                            |--> Open-Meteo forecast (kept 15 min)
              |                            |--> tiles/ -> sun maths
              |<-- answer + sun path ------|
              |<-- nearby tiles (3D) -- static files
```

The sun maths lives only in the API. The page plays back the sun path it gets.

## Parts

| Folder | Job | Language |
|---|---|---|
| `tools/` | Make the map files | Node |
| `tiles/` | The map files, no database | gzipped JSON |
| `ground/` | Streets, water and trees, made from the BGT map | gzipped JSON |
| `api/` | Address, forecast, sun maths | C# |
| `api.tests/` | Tests for the sun maths | C# |
| `web/` | Search bar, answer, 3D | React + Three.js (React Three Fiber) |

## Steps

1. Map files and API: address in, sun times out (done)
2. Page: search bar and the answer (done)
3. 3D: your home, shadows, play the day (done)
4. Nicer look: streets, trees, water (done), the Brink as a start you can move through (done), sun in the sky + night + fly to a house (done), clouds
5. Online, with a share link

## Run it

Two terminals, then open http://localhost:5173

```
cd api && ~/.dotnet/dotnet run --launch-profile http
cd web && npm install && npm run dev
```

## Not now

Accounts, database, phone app, notifications, other cities.
