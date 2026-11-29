---
name: log-to-quantities
description: "Turns a site log entry, written the way people talk, into an entry with its measurements in meters, and checks it is within range. Use it when someone dictates a pour, asks for concrete, steel or formwork quantities, or units need checking."
---

# From the site log to quantities

The math is not done from memory: the code does it.

## Steps

1. Separate each pour: which element (footings, columns, beams or slab), how many and their measurements.
2. Write down each measurement with the unit that was said. If it was not said, ask for it; do not assume it.
3. Convert the measurements to meters and show each conversion (30 cm → 0.30 m).
4. Call `validar_entrada` on the `obra-demo` server with the entry in meters. If something is out of range, say the field, the value and the range, and ask what was meant.
5. For prices use only `precios_de_ejemplo`. If someone asks for one that is not on the list, say so; do not make it up.
6. The estimate is computed by estimate.py. `estimado_de_la_muestra` returns the one for the sample log.
7. Do not do structural design or checks against seismic codes.
