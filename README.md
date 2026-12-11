# Sun Today

**Will your home get sun today?** Type an address in Deventer and see how many minutes of sun your windows get, which side is best, and watch the cool shadows move through the day in 3D.

![The answer page for Brink 1 in Deventer](docs/answer.png)

## What it does

- Finds your building in a 3D model of the city and the windows on your floor
- Traces the sun every 5 minutes and checks if other buildings block it
- Mixes in the weather forecast, so you get a real-world estimate and a clear-sky maximum
- Shows it all in a 3D scene with real shadows, traffic and a day/night cycle you can play with

![The start map of the Brink](docs/start.png)

## How it works

```
ONCE     3DBAG (3D buildings) + BGT (map) -> tools/ (Node) -> tiles/ + ground/ (250 m files)

VISIT    web/ (React) --address--> api/ (C#) --> PDOK address search
              ^                        |----> Open-Meteo forecast
              |                        '----> tiles/ -> sun + shade maths
              '---- answer + 3D tiles -'
```

The sun and shade maths live only in the API. The website draws the same buildings the API used, so the shadows you see match the number you get.

| Folder              | Job                                                     | Tech                                                     |
| ------------------- | ------------------------------------------------------- | -------------------------------------------------------- |
| `api/`              | Addresses, forecast, sun position, shade by ray tracing | C# / .NET 10 minimal API                                 |
| `api.tests/`        | Tests for the sun maths                                 | xUnit                                                    |
| `web/`              | Search, answer, 3D scene                                | React 19, TypeScript, Three.js (React Three Fiber), Vite |
| `tools/`            | Turn open data into small map tiles                     | Node                                                     |
| `tiles/`, `ground/` | The prepared map tiles (gzipped JSON, no database)      |                                                          |

## Run it

You need .NET 10 and Node 24. Start the API and the website in two terminals, then open http://localhost:5173.

```bash
cd api && dotnet run --launch-profile http
```

```bash
cd web && npm install && npm run dev
```

The map tiles are already in the repo. To rebuild them from the source data (downloads about 600 MB):

```bash
cd tools && npm install && npm run tiles && npm run ground
```

Or run everything in one container, then open http://localhost:8080:

```bash
docker build -t sun-today . && docker run --rm -p 8080:8080 -e BehindProxy=false sun-today
```

## Security

- Per-IP rate limits (IPv6 grouped per /64): 20 sun answers, 60 searches and 800 map tiles per minute, with at most 4 sun answers calculated at once.
- Strict Content Security Policy and other security headers.
- The container runs as a non-root user.

## Checks

```bash
dotnet test api.tests
```

```bash
cd web && npm run lint && npm run build
```

GitHub Actions runs both on every push.

## Limits

Deventer only. Trees and balconies are not counted as shade.

## Data

- Buildings: [3DBAG](https://3dbag.nl) by tudelft3d and 3DGI (CC BY 4.0)
- Addresses and map: [PDOK](https://www.pdok.nl) (BAG, BGT)
- Weather: [Open-Meteo](https://open-meteo.com) (CC BY 4.0)
