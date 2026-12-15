import PlanForm from '../../plan-form';

export default function EditPlanPage({ params }: { params: { id: string } }) {
  return <PlanForm planId={Number(params.id)} />;
}
