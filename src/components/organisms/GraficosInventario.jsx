import { Chart as ChartJS, ArcElement, BarElement, CategoryScale, LinearScale, Legend, Tooltip } from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, Legend, Tooltip);

export function resumirInventario(productos) {
  const categorias = new Map();
  productos.forEach(producto => {
    const resumen = categorias.get(producto.categoria) ?? { categoria: producto.categoria, cantidad: 0, stock: 0 };
    resumen.cantidad += 1;
    resumen.stock += producto.stockDisponible;
    categorias.set(producto.categoria, resumen);
  });
  return [...categorias.values()];
}

const colores = ['#0d6efd', '#0b2239', '#198754', '#6c757d', '#ffc107', '#0dcaf0', '#6610f2'];
const opciones = {
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
  plugins: { legend: { position: 'bottom', labels: { color: '#212529', boxWidth: 14 } } }
};

export default function GraficosInventario({ categorias }) {
  if (categorias.length === 0) return null;
  const labels = categorias.map(resumen => resumen.categoria);
  return <div className="row g-4 mb-4">
    <div className="col-12 col-lg-6">
      <article className="card tarjeta-producto h-100 p-3">
        <h3 className="h5">Productos por categoría</h3>
        <div className="grafico-inventario">
          <Doughnut role="img" aria-label="Productos por categoría" aria-describedby="distribucion-inventario"
            options={opciones} data={{ labels, datasets: [{ label: 'Productos',
              data: categorias.map(resumen => resumen.cantidad),
              backgroundColor: categorias.map((_, indice) => colores[indice % colores.length]) }] }} />
        </div>
      </article>
    </div>
    <div className="col-12 col-lg-6">
      <article className="card tarjeta-producto h-100 p-3">
        <h3 className="h5">Stock disponible por categoría</h3>
        <div className="grafico-inventario">
          <Bar role="img" aria-label="Stock disponible por categoría" aria-describedby="distribucion-inventario"
            options={{ ...opciones, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } }}
            data={{ labels, datasets: [{ label: 'Unidades disponibles',
              data: categorias.map(resumen => resumen.stock), backgroundColor: '#0d6efd' }] }} />
        </div>
      </article>
    </div>
  </div>;
}
