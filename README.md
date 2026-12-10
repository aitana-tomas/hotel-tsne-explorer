# Explorador t-SNE de reservas hoteleras

Aplicación web interactiva para explorar reservas de City Hotel y Resort Hotel mediante un mapa t-SNE. Los datos se limpian y las coordenadas se calculan previamente con Python; la web carga ese resultado para mostrarlo y no vuelve a calcular t-SNE.

## Demo

[Abrir la aplicación](https://aitana-tomas.github.io/hotel-tsne-explorer/).

## Vista previa

![Captura de pantalla del Explorador t-SNE de reservas hoteleras](./captura.PNG)

**Autora:** Aitana Tomás San Martin  
**Fuente de datos:** Antonio, N. et al., *Hotel Booking Demand*, [ScienceDirect](https://doi.org/10.1016/j.dib.2018.11.126).

## Datos y preparación

El archivo de entrada `hotel_bookings.csv` contiene 119.390 reservas y 32 columnas. El script [scripts/prepare_data.py](./scripts/prepare_data.py) aplica estas reglas:

1. Conserva reservas con menos de 5 adultos.
2. Sustituye los valores ausentes de `children` por 0 y conserva reservas con menos de 5 niños y menos de 5 bebés.
3. Conserva valores de ADR mayores que 0 y menores que 1.000.
4. Exige al menos un huésped y una noche de estancia.
5. Excluye las reservas canceladas (`is_canceled = 0`).

Con el archivo de entrada utilizado para generar los datos incluidos, quedan **73.386 reservas**. Para las variables categóricas usadas en el cálculo, los valores ausentes se etiquetan como `Unknown`.

El script también deriva variables para colorear y explorar el mapa:

- **Perfil del grupo:** Solo, Pareja, Familia, Grupo adultos u Otros.
- **Temporada** y **tipo de estancia** (solo fin de semana, solo entre semana o mixta).
- **Número de huéspedes, noches, antelación y ADR**, agrupados en intervalos; también separa noches de fin de semana y entre semana.
- **País:** los ocho países más frecuentes se muestran por separado y el resto como Otros.
- **Contexto de estancia:** Corporate/Aviation se agrupan como Trabajo; las demás reservas se clasifican por noches de fin de semana, entre semana o ambas.
- Otras variables disponibles incluyen tipo de habitación, segmento de mercado, depósito, comida, canal de distribución, tipo de cliente, repetición, solicitudes especiales y cambios o historial de reservas.

El total de huéspedes se calcula sumando adultos, niños y bebés. El archivo de origen no indica cuántas habitaciones incluye cada reserva, así que no se calcula un valor de huéspedes por habitación.

## Cálculo del mapa

El embedding se calcula sobre todas las reservas limpias en un solo ajuste. Las variables de entrada son:

- Numéricas: `total_guests`, `total_nights` y `lead_time`, estandarizadas con `StandardScaler`.
- Categóricas: `reserved_room_type`, `market_segment`, `deposit_type` y `meal`, codificadas con `OneHotEncoder(handle_unknown="ignore")`.

La matriz resultante se reduce con PCA, usando hasta 30 componentes (limitado por el número de columnas y filas). Con los datos actuales la matriz tiene 27 columnas, por lo que PCA conserva 27 componentes.

Parámetros de t-SNE:

| Parámetro | Valor |
| --- | --- |
| Dimensiones | 2 |
| Perplexity | 40 |
| Learning rate | `auto` |
| Inicialización | `pca` |
| Iteraciones | 1.000 |
| Método | Barnes–Hut |
| Ángulo | 0,5 |
| Métrica | Euclídea |
| Semilla aleatoria | 42 |

City Hotel y Resort Hotel se muestran como paneles separados, pero usan las mismas coordenadas calculadas conjuntamente. t-SNE conserva principalmente vecindades locales: las distancias entre grupos alejados no deben interpretarse como distancias globales exactas. Cambios en los datos, parámetros o versiones de las bibliotecas pueden producir coordenadas diferentes.


## Uso de la aplicación

- Cambia entre la comparación de City Hotel y Resort Hotel y la vista **Hoteles juntos**.
- En **City vs Resort**, el selector de color se comparte entre ambos mapas. En **Hoteles juntos**, compara dos mapas **ALL DATA** y elige una variable de color independiente para cada uno.
- En variables categóricas puedes buscar, mostrar u ocultar categorías de cada mapa.
- Elige una paleta y explora el mapa con zoom y desplazamiento.
- Pasa el cursor por los puntos o selecciónalos para consultar los detalles de la reserva.
- Abre el botón **?** para consultar la fuente, el tratamiento de los datos y cómo interpretar la visualización.

El mapa se carga en el navegador desde el CSV comprimido; el tiempo inicial depende del tamaño del archivo y de la memoria disponible en el dispositivo.
