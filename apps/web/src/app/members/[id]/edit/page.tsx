import MemberForm from '../../member-form';

export default function EditMemberPage({ params }: { params: { id: string } }) {
  return <MemberForm memberId={Number(params.id)} />;
}
