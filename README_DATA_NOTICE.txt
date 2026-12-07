Datos del mapa

El mapa utiliza el resultado precalculado guardado en public/data/hotel_bookings_tsne.csv.gz.
Para regenerar ese archivo, coloca hotel_bookings.csv en la raíz del proyecto y ejecuta:

  py scripts\prepare_data.py hotel_bookings.csv

El script también genera public/data/metadata.json. El CSV original solo es necesario para regenerar el resultado; la web utiliza el CSV comprimido.
