import { Progress, Stack, Text } from '@noesis/design-system';

export const Arranging = () => (
  <Stack gap={6} w={240} p="sm" style={{ borderRadius: 8, boxShadow: '0 4px 16px rgba(0,0,0,.12)' }}>
    <Text fz="sm">Arranging 812 elements…</Text>
    <Progress value={45} size="xs" aria-label="Arranging the diagram" />
  </Stack>
);

export const Sizes = () => (
  <Stack gap="md" w={280}>
    <Progress value={30} size="xs" />
    <Progress value={50} size="sm" />
    <Progress value={70} size="md" />
  </Stack>
);

export const Colors = () => (
  <Stack gap="md" w={280}>
    <Progress value={60} />
    <Progress value={60} color="gray" />
    <Progress value={60} color="teal" />
  </Stack>
);
