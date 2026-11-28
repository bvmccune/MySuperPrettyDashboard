export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    const jsonHeaders = {
      "Content-Type": "application/json; charset=UTF-8",
      "Cache-Control": "no-store, no-cache, must-revalidate"
    };



    let detailAllowed = false;
    // Authentication is checked before reading the request body or accessing KV.
    // Credentials stay in headers; query parameters are never credentials.
    if (
      url.pathname === "/calendar" &&
      (request.method === "GET" || request.method === "POST")
    ) {
      if (url.protocol !== "https:") {
        return calendarAuthError(426, "HTTPS is required", jsonHeaders);
      }
      try {
        const authorization = await authorizeCalendar(request, env);
        if (authorization.status) {
          return calendarAuthError(authorization.status, authorization.error, jsonHeaders);
        }
        detailAllowed = authorization.detailAllowed === true;
      } catch {
        // Configuration/runtime failures must never expose an anonymous feed.
        return calendarAuthError(
          503, "Calendar authentication is unavailable", jsonHeaders
        );
      }
    }

    // =====================================================
    // HEALTH CHECK
    // =====================================================

    if (url.pathname === "/" && request.method === "GET") {
      return new Response(
        JSON.stringify(
          {
            ok: true,
            service: "My Pretty Calendar"
          },
          null,
          2
        ),
        {
          status: 200,
          headers: jsonHeaders
        }
      );
    }


    // =====================================================
    // GET /calendar
    //
    // updated_at   = last Shortcut POST
    // polled_at    = fresh ISO timestamp for every GET
    // polled_epoch = fresh Unix timestamp for every GET
    //
    // TRMNL uses polled_epoch as its authoritative NOW.
    // =====================================================

    if (
      url.pathname === "/calendar" &&
      request.method === "GET"
    ) {
      try {
        const stored =
          await env.CALENDAR_DATA.get("calendar", "json");

        const now =
          new Date();

        const polledAt =
          now.toISOString();

        const polledEpoch =
          Math.floor(now.getTime() / 1000);


        if (!stored) {
          return new Response(
            JSON.stringify(
              {
                events: [],
                updated_at: null,
                polled_at: polledAt,
                polled_epoch: polledEpoch
              },
              null,
              2
            ),
            {
              status: 200,
              headers: jsonHeaders
            }
          );
        }


        return new Response(
          JSON.stringify(
            {
              events:
                Array.isArray(stored.events)
                  ? stored.events.map(event => projectCalendarEvent(event, detailAllowed))
                  : [],

              updated_at:
                stored.updated_at || null,

              polled_at:
                polledAt,

              polled_epoch:
                polledEpoch
            },
            null,
            2
          ),
          {
            status: 200,
            headers: jsonHeaders
          }
        );

      } catch (error) {
        return new Response(
          JSON.stringify(
            {
              ok: false,
              error: "Unable to load calendar"
            },
            null,
            2
          ),
          {
            status: 500,
            headers: jsonHeaders
          }
        );
      }
    }


    // =====================================================
    // POST /calendar
    // =====================================================

    if (
      url.pathname === "/calendar" &&
      request.method === "POST"
    ) {
      try {
        const rawBody =
          await request.text();

        const incomingEvents =
          parseIncomingEvents(rawBody);


        const cleanedEvents = [];

        let providerBirthdaysRemoved = 0;


        // =================================================
        // CLEAN + FILTER EVENTS
        // =================================================

        for (const rawEvent of incomingEvents) {
          if (
            !rawEvent ||
            typeof rawEvent !== "object"
          ) {
            continue;
          }


          let summary =
            rawEvent.summary == null
              ? ""
              : String(rawEvent.summary).trim();

          const start =
            rawEvent.start == null
              ? ""
              : String(rawEvent.start).trim();

          const end =
            rawEvent.end == null
              ? ""
              : String(rawEvent.end).trim();

          const calendar =
            rawEvent.calendar == null
              ? ""
              : String(rawEvent.calendar).trim();


          const allDay =
            rawEvent.all_day === true ||
            String(rawEvent.all_day).toLowerCase() === "true";


          if (
            summary === "" ||
            start === "" ||
            end === ""
          ) {
            continue;
          }


          // =================================================
          // CUSTOM BIRTHDAYS
          // =================================================

          const isCustomBirthday =
            summary.startsWith("BDAY|");


          // =================================================
          // PROVIDER-GENERATED BIRTHDAYS
          //
          // Matches:
          // Jane Smith's birthday
          // Jane Smith’s birthday
          //
          // Does not match:
          // Jane's Birthday Party
          // Birthday dinner
          // =================================================

          const isProviderBirthday =
            !isCustomBirthday &&
            allDay &&
            /['\u2019]s birthday$/i.test(summary);


          if (isProviderBirthday) {
            providerBirthdaysRemoved += 1;
            continue;
          }


          // =================================================
          // CUSTOM BIRTHDAY MARKER
          // =================================================

          if (isCustomBirthday) {
            summary =
              summary.replace(
                /^BDAY\|/,
                "\u2665 "
              );
          }


          cleanedEvents.push({
            summary: summary,
            start: start,
            end: end,
            all_day: allDay,
            calendar: calendar,
            ...optionalCalendarDetails(rawEvent)
          });
        }


        // =================================================
        // EXACT DEDUPLICATION
        // =================================================

        const uniqueEvents = [];

        const seen =
          new Map();


        for (const event of cleanedEvents) {
          const key = [
            event.summary,
            event.start,
            event.end,
            event.calendar
          ].join("||");


          if (seen.has(key)) {
            const previous = seen.get(key);
            for (const field of Object.keys(DETAIL_LIMITS)) {
              if (!previous[field] && event[field]) previous[field] = event[field];
            }
            continue;
          }


          seen.set(key, event);

          uniqueEvents.push(event);
        }


        const duplicatesRemoved =
          cleanedEvents.length -
          uniqueEvents.length;


        // =================================================
        // STORE CALENDAR DATA
        //
        // updated_at only changes when Shortcut POSTs.
        // =================================================

        const updatedAt =
          new Date().toISOString();


        const payloadToStore = {
          events: uniqueEvents,
          updated_at: updatedAt
        };


        await env.CALENDAR_DATA.put(
          "calendar",
          JSON.stringify(payloadToStore)
        );


        return new Response(
          JSON.stringify(
            {
              ok: true,
              events_received: incomingEvents.length,
              events_saved: uniqueEvents.length,
              duplicates_removed: duplicatesRemoved,
              provider_birthdays_removed:
                providerBirthdaysRemoved,
              updated_at: updatedAt
            },
            null,
            2
          ),
          {
            status: 200,
            headers: jsonHeaders
          }
        );

      } catch (error) {
        return new Response(
          JSON.stringify(
            {
              ok: false,
              error: "Calendar update failed"
            },
            null,
            2
          ),
          {
            status: 400,
            headers: jsonHeaders
          }
        );
      }
    }


    // =====================================================
    // EVERYTHING ELSE
    // =====================================================

    return new Response(
      JSON.stringify(
        {
          ok: false,
          error: "Not found"
        },
        null,
        2
      ),
      {
        status: 404,
        headers: jsonHeaders
      }
    );
  }
};


// =========================================================
// SHORTCUT BODY PARSER
// =========================================================

function parseIncomingEvents(rawBody) {
  if (!rawBody) {
    return [];
  }


  let value =
    rawBody.trim();


  if (value === "") {
    return [];
  }


  for (let attempt = 0; attempt < 4; attempt += 1) {
    if (typeof value !== "string") {
      break;
    }


    const trimmed =
      value.trim();


    if (trimmed === "") {
      return [];
    }


    try {
      value =
        JSON.parse(trimmed);

    } catch (error) {
      return parseNewlineJSON(trimmed);
    }
  }


  return extractEvents(value);
}


// =========================================================
// EXTRACT EVENTS
// =========================================================

function extractEvents(value) {
  if (Array.isArray(value)) {
    return value;
  }


  if (
    value &&
    typeof value === "object"
  ) {
    if (Array.isArray(value.events)) {
      return value.events;
    }


    if (
      typeof value.events === "string"
    ) {
      return parseIncomingEvents(
        value.events
      );
    }
  }


  if (typeof value === "string") {
    return parseIncomingEvents(value);
  }


  return [];
}


// =========================================================
// NEWLINE-SEPARATED JSON FALLBACK
// =========================================================

function parseNewlineJSON(text) {
  const events = [];


  const lines =
    text
      .split(/\r?\n/)
      .map(function (line) {
        return line.trim();
      })
      .filter(function (line) {
        return line !== "";
      });


  for (const line of lines) {
    try {
      const parsed =
        JSON.parse(line);


      if (Array.isArray(parsed)) {
        events.push(...parsed);

      } else if (
        parsed &&
        typeof parsed === "object" &&
        Array.isArray(parsed.events)
      ) {
        events.push(...parsed.events);

      } else if (
        parsed &&
        typeof parsed === "object"
      ) {
        events.push(parsed);
      }

    } catch (error) {
      // Ignore malformed individual lines.
    }
  }


  return events;
}

// =========================================================
// CALENDAR AUTHENTICATION
// =========================================================

const CALENDAR_TOKEN_NAMES = [
  "IPHONE_WRITE_TOKEN",
  "TRMNL_READ_TOKEN",
  "SMARTYNOTE_READ_TOKEN"
];
const TOKEN_PATTERN = /^[A-Za-z0-9._~+/-]+=*$/;
const MAX_TOKEN_LENGTH = 4096;

async function authorizeCalendar(request, env) {
  const expected = CALENDAR_TOKEN_NAMES.map(name => env[name]);
  if (expected.some(value =>
    typeof value !== "string" ||
    value.length === 0 ||
    value.length > MAX_TOKEN_LENGTH ||
    !TOKEN_PATTERN.test(value)
  )) {
    return {status: 503, error: "Calendar authentication is unavailable"};
  }

  const header = request.headers.get("Authorization") || "";
  if (header.length > MAX_TOKEN_LENGTH + 16) {
    return {status: 401, error: "Unauthorized"};
  }
  const match = /^Bearer +([A-Za-z0-9._~+/-]+=*)$/i.exec(header);
  if (!match || match[1].length > MAX_TOKEN_LENGTH) {
    return {status: 401, error: "Unauthorized"};
  }

  // Fixed-length digests permit timing-safe comparison even for different
  // token lengths. Workers supplies this Web Crypto extension.
  const encoder = new TextEncoder();
  const [provided, writer, trmnl, smartynote] = await Promise.all(
    [match[1], ...expected].map(value =>
      crypto.subtle.digest("SHA-256", encoder.encode(value))
    )
  );
  const equal = (a, b) => crypto.subtle.timingSafeEqual(a, b);

  // A read token must never also grant write access. Reader tokens may share
  // a value for basic read access only; rich details require distinct readers.
  const writerIsTrmnl = equal(writer, trmnl);
  const writerIsSmartynote = equal(writer, smartynote);
  if (writerIsTrmnl || writerIsSmartynote) {
    return {status: 503, error: "Calendar authentication is unavailable"};
  }

  // Evaluate every comparison before deciding, including both read tokens.
  const isWriter = equal(provided, writer);
  const isTrmnl = equal(provided, trmnl);
  const isSmartynote = equal(provided, smartynote);
  const allowed = request.method === "POST"
    ? isWriter
    : request.method === "GET" && (isTrmnl || isSmartynote);

  return allowed ? {detailAllowed: request.method === 'GET' && isSmartynote && !isTrmnl} : {status: 401, error: "Unauthorized"};
}

function calendarAuthError(status, error, headers) {
  return new Response(
    JSON.stringify({ok: false, error}),
    {
      status,
      headers: {
        ...headers,
        ...(status === 401 ? {"WWW-Authenticate": 'Bearer realm="calendar"'} : {})
      }
    }
  );
}


const DETAIL_LIMITS = {location:2048,description:32000,url:4096,organizer:2048,attendees:12000};
function optionalCalendarDetails(event) {
  const details = {};
  for (const [key, limit] of Object.entries(DETAIL_LIMITS)) {
    const value = event[key];
    if (typeof value === 'string' && value.trim()) details[key] = value.trim().slice(0,limit);
  }
  return details;
}
function projectCalendarEvent(event, detailAllowed) {
  const {summary,start,end,all_day,calendar} = event;
  return {summary,start,end,all_day,calendar,...(detailAllowed ? optionalCalendarDetails(event) : {})};
}
