import ServiceForm from '../../service-form';

export default function EditServicePage({ params }: { params: { id: string } }) {
  return <ServiceForm serviceId={Number(params.id)} />;
}
