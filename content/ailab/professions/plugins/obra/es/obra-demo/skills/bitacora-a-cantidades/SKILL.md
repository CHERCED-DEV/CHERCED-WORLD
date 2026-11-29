---
name: bitacora-a-cantidades
description: "Pasa una entrada de bitácora de obra, escrita como se habla, a una entrada con sus medidas en metros, y revisa que esté dentro de rango. Úsala cuando dicten una fundida, pidan cantidades de concreto, acero o formaleta, o haya que revisar unidades."
---

# De la bitácora a cantidades

Las cuentas no se hacen de memoria: las hace el código.

## Pasos

1. Separa cada fundida: qué elemento (zapatas, columnas, vigas o placa), cuántos y sus medidas.
2. Anota cada medida con la unidad que se dijo. Si no se dijo, pregúntala; no la supongas.
3. Pasa las medidas a metros y muestra cada conversión (30 cm → 0,30 m).
4. Llama a `validar_entrada` del servidor `obra-demo` con la entrada en metros. Si algo queda fuera de rango, di el campo, el valor y el rango, y pregunta qué se quiso decir.
5. Para precios usa solo `precios_de_ejemplo`. Si piden uno que no está en la lista, dilo; no lo inventes.
6. El estimado lo calcula estimate.py. `estimado_de_la_muestra` trae el de la bitácora de ejemplo.
7. No hagas diseño estructural ni revisiones de normas sismorresistentes.
