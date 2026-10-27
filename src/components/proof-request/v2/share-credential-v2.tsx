import {
  ApplicableCredentialOrFailureHint,
  CredentialListItem,
  CredentialType,
  PresentationDefinitionV2Claim,
} from '@procivis/react-native-one-core';
import React, { FunctionComponent, useCallback, useMemo } from 'react';
import {
  Dimensions,
  ImageSourcePropType,
  StyleProp,
  StyleSheet,
  ViewStyle,
} from 'react-native';

import {
  CredentialDetailsCardListItem,
  useAppColorScheme,
} from '../../../ui-components';
import {
  concatTestID,
  getValidityState,
  useCoreConfig,
  ValidityState,
} from '../../../utils';
import { shareCredentialCardFromV2PresentationCredential } from '../../../utils/parsers/credential-sharing-v2';
import { SelectShareCredentialCardNotice } from '../select-share-credential-card-notice';
import { ShareCredentialCardNotice } from '../share-credential-card-notice';
import { ShareCredentialLabels } from './share-credential-v2-group';

export type ShareCredentialV2Props = {
  credentialQuery: ApplicableCredentialOrFailureHint;
  credentialRequestId: string;
  expanded?: boolean;
  grouped?: boolean;
  headerAccessory?: React.ComponentType<any> | React.ReactElement;
  labels: ShareCredentialLabels;
  language: string;
  lastItem?: boolean;
  onHeaderPress?: (_credentialId?: string) => void;
  onImagePreview: (title: string, image: ImageSourcePropType) => void;
  onSelectCredential?: () => void;
  onSelectField: (
    credentialId: CredentialListItem['id'],
    fieldPath: PresentationDefinitionV2Claim['path'],
    selected: boolean,
    allUserConsentAttributesSelected?: boolean,
  ) => void;
  selectedCredentialId?: CredentialListItem['id'];
  selectedFields?: Array<PresentationDefinitionV2Claim['path']>;
  style?: StyleProp<ViewStyle>;
  testID: string;
  userConsentWarningLabel?: string;
};

export const GroupedShareCredentialV2Padding = 4;

export const ShareCredentialV2: FunctionComponent<ShareCredentialV2Props> = ({
  credentialQuery,
  credentialRequestId,
  expanded,
  grouped,
  headerAccessory,
  labels,
  language,
  lastItem,
  onHeaderPress,
  onImagePreview,
  onSelectCredential,
  onSelectField,
  selectedCredentialId,
  selectedFields,
  style,
  testID,
  userConsentWarningLabel,
}) => {
  const colorScheme = useAppColorScheme();
  const applicableCredentials =
    credentialQuery.type_ === 'APPLICABLE_CREDENTIALS'
      ? credentialQuery.applicableCredentials
      : undefined;
  const failureHint =
    credentialQuery.type_ === 'FAILURE_HINT'
      ? credentialQuery.failureHint
      : undefined;
  const credential =
    applicableCredentials?.find((c) => c.id === selectedCredentialId) ??
    applicableCredentials?.[0];
  const { data: config } = useCoreConfig();
  const cardWidth = useMemo(
    () =>
      Dimensions.get('window').width -
      32 -
      (grouped ? GroupedShareCredentialV2Padding * 2 : 0),
    [grouped],
  );
  const purpose =
    credentialQuery.type_ === 'APPLICABLE_CREDENTIALS'
      ? credentialQuery.purpose?.[language]
      : undefined;

  const multipleCredentialsAvailable = Boolean(
    applicableCredentials?.length && applicableCredentials.length > 1,
  );

  const validityState = getValidityState(
    credential
      ? {
          ...credential,
          issuer: credential?.issuer?.id,
          schema: {
            ...credential.schema,
            formats: [
              {
                ecosystemSchemaId: credential.schema.schemaId,
                format: credential.schema.format,
              },
            ],
            walletAttestation: {
              keyStorageSecurityLevel: credential.schema.keyStorageSecurity,
              requireInstanceAttestation:
                credential.schema.requiresWalletInstanceAttestation,
              monitorCredentialLifetime: false,
            },
          },
          type: CredentialType.SINGLE,
        }
      : undefined,
  );

  const footer = useMemo(() => {
    if (!expanded) {
      return;
    }
    if (validityState === ValidityState.Revoked) {
      return (
        <ShareCredentialCardNotice
          testID={concatTestID(testID, 'notice.revoked')}
          text={labels.revokedCredentialNotice}
        />
      );
    }
    if (validityState === ValidityState.Suspended) {
      return (
        <ShareCredentialCardNotice
          testID={concatTestID(testID, 'notice.suspended')}
          text={labels.suspendedCredentialNotice}
        />
      );
    }

    if (failureHint?.reason.toString() === 'VALIDITY') {
      return (
        <ShareCredentialCardNotice
          testID={concatTestID(testID, 'notice.invalid')}
          text={labels.invalidCredentialNotice}
        />
      );
    }

    if (multipleCredentialsAvailable) {
      return (
        <SelectShareCredentialCardNotice
          buttonTitle={labels.multipleCredentialsSelect}
          onPress={onSelectCredential}
          testID={concatTestID(testID, 'notice.multiple')}
          text={labels.multipleCredentialsNotice}
        />
      );
    }
  }, [
    expanded,
    failureHint?.reason,
    labels.invalidCredentialNotice,
    labels.multipleCredentialsNotice,
    labels.multipleCredentialsSelect,
    labels.revokedCredentialNotice,
    labels.suspendedCredentialNotice,
    multipleCredentialsAvailable,
    onSelectCredential,
    testID,
    validityState,
  ]);

  const onAttributeSelected = useCallback(
    (
      fieldPath: PresentationDefinitionV2Claim['path'],
      selected: boolean,
      allUserConsentAttributesSelected: boolean,
    ) => {
      if (!selectedCredentialId) {
        return;
      }
      onSelectField(
        selectedCredentialId,
        fieldPath,
        selected,
        allUserConsentAttributesSelected,
      );
    },
    [onSelectField, selectedCredentialId],
  );

  if (!config) {
    return null;
  }

  const {
    card: { header, ...card },
    attributes,
  } = shareCredentialCardFromV2PresentationCredential(
    credential,
    failureHint,
    Boolean(expanded),
    multipleCredentialsAvailable,
    purpose,
    selectedFields,
    config,
    testID,
    labels,
    language,
  );

  if (headerAccessory) {
    header.accessory = headerAccessory;
  }

  return (
    <CredentialDetailsCardListItem
      attributes={attributes}
      card={{
        ...card,
        credentialId: credentialRequestId,
        header,
        onHeaderPress,
        width: cardWidth,
      }}
      expanded={expanded}
      footer={footer}
      lastItem={lastItem}
      onAttributeSelected={onAttributeSelected}
      onImagePreview={onImagePreview}
      style={[
        styles.credential,
        grouped ? styles.groupedCredential : styles.bordered,
        { borderColor: colorScheme.background },
        style,
      ]}
      testID={testID}
      userConsentWarningLabel={userConsentWarningLabel}
    />
  );
};

const styles = StyleSheet.create({
  bordered: {
    borderWidth: 1,
  },
  credential: {
    borderRadius: 10,
    borderWidth: 0,
    marginBottom: 8,
  },
  groupedCredential: {
    marginHorizontal: GroupedShareCredentialV2Padding,
  },
});
