# Mongolia Monitor · Монголын мэдээллийн нэгдсэн систем

Mongolia Monitor (Rainy Monitor) нь Монгол Улсын хэмжээнд нээлттэй мэдээллийг нэгтгэн харуулах Монгол хэл дээрх хяналтын самбар. **21 аймаг, Улаанбаатар** хотын төвүүд, цаг агаар, агаарын чанар, байгалийн үзэгдэл, замын хөдөлгөөн, нийтийн камер, валютын ханш, эх сурвалжийн төлөвийг нэг системд төвлөрүүлэв.

World Monitor-ийн олон эх сурвалжийг нэг газар нэгтгэх ерөнхий санаанаас сэдэвлэсэн, шинээр бичсэн бие даасан апп. World Monitor-ийн код, интерфэйс эсвэл өгөгдлийг хуулбарлаагүй.

## Ажиллуулах

Node.js ≥ 22.15 шаардлагатай. Нэмэлт npm dependency, API key, өгөгдлийн сан шаардахгүй.

```bash
git clone https://github.com/ssboroo/Rainy-Monitor.git
cd Rainy-Monitor
npm start
```

Хөтөч дээр **http://localhost:3000**-г нээнэ.

- `npm run dev` — өөрчлөлтийг ажиглаж хөгжүүлэх
- `npm run check` — синтакс болон автомат тест
- `npm test` — нэгж, интеграцийн тест
- `PORT=8080 npm start` — өөр порт сонгох (Windows PowerShell: `$env:PORT="8080"; npm start`)

## Үндсэн боломж

- **Монгол Улсын зураг:** бодит гео өгөгдөл дээр 22 захиргааны хил, цаг агаар, USGS газар хөдлөлтийн цэгүүд; томруулах, зөөх, давхарга сонгох, аймгийг дарах.
- **Аймгийн хяналт:** одоогийн температур, мэдрэгдэх хэм, чийгшил, салхи, салхины ширүүсэлт, тав хоногийн төлөв; нэрээр хайх, хэм/салхиар эрэмбэлэх.
- **Агаарын чанар:** нийслэлийн CAMS загварын US AQI, PM2.5, PM10. Энэ нь хэмжилтийн станцын бодит утга биш.
- **Газар хөдлөлт:** Монгол орчмын (40–54°N, 86–121°E) USGS M2.5+ бүртгэл, сүүлийн 30 хоног; магнитудын шүүлтүүр, эх сурвалжийн дэлгэрэнгүй холбоос.
- **Замын хөдөлгөөн:** Улаанбаатарын OpenStreetMap газрын зураг, Leaflet 1.9.4, OSRM маршрутын бодит замын геометр, зай болон тооцоолсон хугацаа. Бодит түгжрэл тооцоогүй. Албан нөхцөлийг UBTraffic дээр нээнэ.
- **Нийтийн замын камер:** UBTraffic-ийн албан ёсны нийтэд зориулсан камерын хэсэг рүү холбоос; зөвшөөрөгдсөн HTTPS HLS урсгалыг HLS.js 1.7.5-ээр тоглуулах ба зогсоох. Нээлттэй дахин дамжуулах API баталгаажаагүй тул шууд урсгал анхдагчаар байхгүй.
- **Валютын ханш:** Монголбанкны зарласан дүнг 9 валютын хувьд, огноо болон төгрөгөөр.
- **Тойм:** ирсэн өгөгдөлд тулгуурласан тооцоолсон хураангуй; AI таамаглал эсвэл албан ёсны гамшгийн сэрэмжлүүлэг биш.
- **Миний хяналт:** аймгуудыг одоор хадгалах, бүх мэдээлэл дундаас Ctrl/Cmd+K ашиглан хайх.
- **Найдвартай ажиллагаа:** автомат шинэчлэлт, эх сурвалж тус бүрийн TTL cache, зэрэг хүсэлтийг нэгтгэх, сүүлчийн амжилттай өгөгдөл, хуучирсан/тасарсан төлөв; JSON экспорт.
- **Жишээ горим:** сүлжээгүй үед интерфэйс турших, бүх өгөгдөл зохиомол гэдгийг тодорхой тэмдэглэсэн.

## Өгөгдлийн эх сурвалж

| Өгөгдөл | Эх сурвалж | Кэш |
|---|---|---|
| Цаг агаар | [Open-Meteo](https://open-meteo.com/en/docs) | 10 мин |
| Агаарын чанар | [Open-Meteo / CAMS](https://open-meteo.com/en/docs/air-quality-api) | 15 мин |
| Газар хөдлөлт | [USGS GeoJSON feeds](https://earthquake.usgs.gov/earthquakes/feed/) | 10 мин |
| Суурь газрын зураг | [OpenStreetMap](https://www.openstreetmap.org/) · Leaflet | хөтчийн кэш |
| Маршрут | [OSRM/FOSSGIS](https://routing.openstreetmap.de/about.html) | 24 цаг |
| Замын хөдөлгөөн, нийтийн камер | [UBTraffic](https://www.ubtraffic.mn/) | албан ёсны веб холбоос |
| Валютын ханш | [Монголбанк](https://www.mongolbank.mn/mn/currency-rates) | 60 мин |
| Захиргааны хил | [geoBoundaries](https://www.geoboundaries.org/) · © OpenStreetMap contributors | статик |

Өгөгдөл татагдахгүй бол алдаа гарсан гэж харуулна. Кэшэд өгөгдөл байвал **хуучирсан** төлөвөөр хадгална; сервер дахин асахад санах ойн кэш цэвэрлэгдэнэ. Бодит горимд жишээ утгыг автоматаар орлуулахгүй. Эх сурвалжийн төлөв холбоос амжилттай татагдсан эсэхийг илэрхийлдэг болохоос тухайн мэдээллийн абсолют үнэн зөв, бүрэн байдал эсвэл амьд хэмжилтийг батлахгүй.

Цаг агаарын утга нь аймгийн төвийн координат дахь загварын тооцоо бөгөөд аймгийн нийт газар нутгийг төлөөлөхгүй. Таван хоногийн төлөв UTC өдрөөр. Газар хөдлөлтийн тэгш өнцөгт хүрээнд хөрш орнуудын зарим цэг багтана; USGS-ийн каталогоос бүгдийг бүртгэх боломжгүй.

Open-Meteo free API нь non-commercial нөхцөлтэй; арилжааны ашиглалтад үйлчилгээний [нөхцөл, төлбөр](https://open-meteo.com/en/pricing)-ийг шалгана. Бусад үйлчилгээний ашиглалтын нөхцөлийг мөн мөрдөнө. Камерын шууд бичлэгийг зөвшөөрөлгүй дахин түгээхгүй.

### Газрын зургийн лиценз

`public/data/mng-adm1.geojson` нь geoBoundaries-ийн MNG ADM1 (boundary year 2017, boundary ID MNG-ADM1-14279143) хялбаршуулсан эх өгөгдөл. Эх сурвалж: OpenStreetMap, Wambacher; лиценз **ODbL 1.0**. Эх өгөгдлийн metadata-г `public/data/mng-adm1.metadata.json` файлд өөрчлөлтгүй хадгалсан. © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [geoBoundaries](https://www.geoboundaries.org/), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Хилийг хууль зүйн албан ёсны хилийн мэдээлэл гэж үзэхгүй.

## Архитектур

```
public/
  index.html             Монгол хэл дээрх responsive dashboard
  styles.css             Үндсэн загвар
  app.js                 Хайлт, фильтр, төлөв, хадгалалт, экспорт
  map.js                 Canvas газрын зураг, геометрийн hit-test
  traffic.js             Leaflet маршрут ба HLS видео тоглуулагч
  traffic-points.js      Нийтийн ойролцоо маршрут цэгүүд
  camera-config.js       Зөвшөөрөгдсөн урсгалын шалгалт
  vendor/                Хувилбар тогтоосон open-source сангууд
  regions.js             Аймгийн төвүүд, нэршил
  data/                  MNG ADM1 гео өгөгдөл, эх сурвалжийн metadata
src/
  server.js              Node HTTP API, статик файлууд, security headers
  providers.js           Өгөгдөл таталт, normalize, кэш, snapshot
  traffic.js             OSRM маршрут, кэш ба хүсэлтийн хязгаар
  demo.js                Тусгаарласан жишээ өгөгдөл
test/                    Parser, cache, гео өгөгдөл, HTTP тест
.github/workflows/       CI
```

### API

- `GET /api/health` — сервисийн төлөв
- `GET /api/snapshot?mode=live` — бодит нэгтгэсэн өгөгдөл (анхдагч)
- `GET /api/snapshot?mode=demo` — жишээ өгөгдөл
- `GET /api/route?from=central&to=west` — нийтийн тогтоосон байршлуудын маршрут, зөвхөн замын загварын хугацаа.

API нь эх сурвалж тус бүрийн `status`, `fetchedAt`, эх сурвалжийн холбоос, нормчилсон хэмжилтүүдийг буцаана. Хэрэглэгч URL өгч серверээр дурын хаяг руу хүсэлт явуулах proxy байхгүй.

### Docker

```bash
docker build -t rainy-monitor .
docker run --rm -p 3000:3000 rainy-monitor
```

Серверийн public deployment-д HTTPS reverse proxy, хүсэлтийн хязгаарлалт, тогтвортой cache storage, логийн мониторинг болон upstream үйлчилгээний нөхцөлийг нэмж тооцоолох хэрэгтэй.

## Traffic & camera модуль (v1.1)

Замын үндсэн индекс нь хөдөлгөөнгүй нөхцлийн тооцоо. OSRM-ийн нээлттэй demo серверийг зөвхөн бага ачаалалтай, арилжааны бус хувийн туршилтад ашиглана; сервер нэг дор нэг хүсэлт, дор хаяж 1.2 секундийн зай, 24 цагийн кэшээр хязгаарласан. Нийтийн production хэрэглээнд өөрийн OSRM сервер эсвэл зөвшөөрөлтэй routing provider тохируулна. Газрын зургийн [OSM tile policy](https://operations.osmfoundation.org/policies/tiles/) ба [routing policy](https://routing.openstreetmap.de/about.html)-г мөрдөнө. Leaflet зураг зөвхөн Замын хөдөлгөөн цэс нээсэн үед татагдана.

Камерын тоглуулагч: `public/data/cameras.json` дахь `streams` жагсаалтад зөвхөн операторын нийтлэх зөвшөөрөлтэй, нийтэд нээлттэй HTTPS m3u8 URL болон `approved: true`, `name`, `area` нэмнэ. Хэрэв сегментүүд өөр host-д байвал зөвшөөрөгдсөн `mediaOrigins` жагсаалтад оруулна. Нууц үг, token, хувийн IP болон зөвшөөрөлгүй урсгалыг оруулахгүй. Node серверийг дахин асаахад CSP зөвшөөрөгдсөн домэйнуудаар шинэчлэгдэнэ. HLS нийлүүлэгч нь CORS-ыг зөв тохируулсан байх ёстой. Hosted preview-д шинэ камер тохируулах бол мөн адил шинэ deploy шаардлагатай.

- [Leaflet 1.9.4](https://github.com/Leaflet/Leaflet) — BSD-2-Clause; лиценз `public/vendor/leaflet/LICENSE.txt`.
- [HLS.js 1.7.5](https://github.com/video-dev/hls.js) — Apache-2.0; лиценз `public/vendor/HLS-LICENSE.txt`.
- [OSRM](https://github.com/Project-OSRM/osrm-backend) — BSD-2-Clause, HTTP routing engine; маршрут нь OpenStreetMap-ийн ODbL өгөгдөл дээр ажиллана.

## Дараагийн хөгжүүлэлт

- Албан ёсны сэрэмжлүүлэг (баталгаажсан API/эрхтэй үед), УБ-ын станцын бодит агаарын хэмжилт.
- ҮСХ, уул уурхай, эрчим хүч, зам тээврийн баталгаажсан өгөгдлийн холболт.
- PostgreSQL/TimescaleDB, түүхэн график, өгөгдлийн чанарын шалгалт, сервер талын мэдэгдэл.
- Хэрэглэгчийн бүртгэл, эрхийн удирдлага, Telegram/имэйл мэдэгдэл.
- Эх сурвалжтай AI товчлол (баталгаатай өгөгдөл, хяналттай хэрэгжүүлэлт).

## Төслийн тухай

Энэ нь олон эх сурвалжийн мэдээллийг нэг дор харуулах анхны ажилладаг хувилбар бөгөөд албан ёсны төрийн мэдээллийн систем биш.

### v1.2: live aggregate traffic & video diagnostic

The traffic screen now requests Dock's documented aggregate road-speed map through `GET /api/congestion`. Set `DOCK_API_KEY` as a **server-only environment secret** (a read-capable key from [Dock quickstart](https://dock.mn/docs/en/quickstart)). Never commit the key, put it in browser code, or use a third party's key. The server caches requests for two minutes, draws only returned segments, differentiates recent/typical/stale measurements, and reports no coverage when the service returns an empty collection. OSRM route duration remains a non-traffic-aware estimate. The official UBTraffic site is the independent live camera/traffic portal.

The camera screen includes an eight-second, locally generated HLS test pattern (not a street camera). No public camera feed is represented as connected unless the operator provides an authorized HLS URL. Test media generated with FFmpeg `testsrc2`, encoded as H.264 MPEG-TS and served from this application; no external video service required.

### v1.2.1: weather availability and rate limiting

The deployable application includes a verified, timestamped Open-Meteo model snapshot for all 22 regional centres, captured at deployment. It is used only as explicitly **stale** data if the primary request fails, never as live or fabricated data. An HTTP 429 triggers a 15-minute backoff rather than repeated upstream requests; a successful fetch replaces the fallback in cache. The age of the last successful fetch is shown in the application.
