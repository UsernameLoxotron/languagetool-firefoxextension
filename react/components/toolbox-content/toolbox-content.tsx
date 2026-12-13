import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
	ToolboxAdapterIframeHost,
	type ToolboxAdapterIframeHostInitConfig,
} from "@advanced-toolbox/adapters/iframe/host";
import type { ToolboxExternalRenderOptions } from "@advanced-toolbox/adapters";
import type {
	ColorScheme,
	ToolboxApplyEvent,
	ToolboxCopyPasteSource,
	ToolboxMonitoringEvent,
	ToolboxSize,
	ToolboxTextContext,
	ToolboxTextFieldCapability,
	ToolboxTextFieldType,
	ToolboxTextSelectionType,
	ToolboxTheme,
	ToolboxUiLanguage,
	ToolboxUserContext,
	ToolboxActionsConfig,
	ToolboxClipboardWriteMeta,
} from "@advanced-toolbox/types";
import { isObject } from "@advanced-toolbox/utils";
import type { ToolboxHostContext } from "../../../common/initialize-toolbox-iframe";
import { elementFactory } from "../../index";
import { classes } from "../../../common/utils";
import { ConfigKey, ExtnConfig } from "../../../init/config";
import { TrackerAdapter } from "../../../common/trackerAdapter";
import { EnvironmentAdapter } from "../../../common/environmentAdapter";
import type { DetectedSentenceLanguage, SentenceRange } from "../../../core/Checker";
import type { LollipopTriggerType } from "../../../lollipop/Lollipop";
import { useBaseCardContext } from "../card-base/hooks";
import { useKeyboardNavigationContext } from "../keyboard-navigation/hooks";

const extnPrefix = ExtnConfig.getInstance().get(ConfigKey.EXTN_PREFIX);

export type ToolboxTriggerType =
	| LollipopTriggerType
	| "contextmenu"
	| "dblclick"
	| "toolbar"
	| "gdocs-native-toolbar"
	| "gc-card"
	| "automatic";

export interface BaseProps {
	type: "toolbox";
	pageSource: string;
	pageUri: string;
	uiLanguage: ToolboxUiLanguage;
	user: ToolboxUserContext;
	theme: ToolboxTheme;
	textContext: ToolboxTextContext;
	textfieldElement: HTMLElement;
	isIdle: boolean;
	hasDarkBackground: boolean;
	inhouseOnly: boolean;
	sentenceRanges: Array<[number, number]>;
	editorText: string;
	triggerType: ToolboxTriggerType;
	selectedSkill: string | null;
	writingSessionId: string | undefined;
	copyPasteSource: ToolboxCopyPasteSource | undefined;
	textFieldCapabilities: ToolboxTextFieldCapability[];
	textFieldType: ToolboxTextFieldType;
	/** Entries of the popup menu in the Toolbox's footer. */
	actionsConfig: ToolboxActionsConfig;
	/** Number of errors in the current seelction for the "Fix all" plugin. */
	errorCount?: number;
	close: () => void;
	onApply: (event: ToolboxApplyEvent) => void;
	onResize: (size: ToolboxSize) => void;
	setTextHighlight: (type: ToolboxTextSelectionType, range: [number, number], isPreview?: boolean) => void;
	removeTextHighlight: () => void;
	onPluginSelect: (pluginId: string, skillId?: string) => void;
	/** Handle the click of an entry of the popup menu in the Toolbox's footer. */
	onActionClick: (action: string) => void;
	onClipboardWrite: (meta: ToolboxClipboardWriteMeta) => void;
}

interface Props extends BaseProps {
	cardId: string;
}

export function isToolboxContentBaseProps(o: unknown): o is BaseProps {
	return isObject(o) && "type" in o && o.type === "toolbox";
}

const LTCompToolboxContent = elementFactory("comp-toolbox-content");

const ToolboxContent: React.FC<Props> = ({
	cardId,
	triggerType: preliminaryTriggerType,
	pageSource,
	pageUri,
	uiLanguage,
	user,
	theme,
	textContext,
	textfieldElement,
	hasDarkBackground,
	copyPasteSource,
	sentenceRanges,
	selectedSkill,
	editorText,
	inhouseOnly,
	isIdle,
	textFieldType,
	textFieldCapabilities,
	writingSessionId,
	actionsConfig,
	errorCount,
	close,
	onApply,
	onResize,
	setTextHighlight,
	onPluginSelect,
	removeTextHighlight,
	onActionClick,
	onClipboardWrite,
}) => {
	const { isEnabled: isKeyboardNavigationEnabled } = useKeyboardNavigationContext();
	const { moveCardIntoViewport } = useBaseCardContext();
	const extnLollipopConfig = useMemo(() => ExtnConfig.getInstance().get(ConfigKey.LOLLIPOP_CONFIG), []);
	const toolboxIframeUrl = EnvironmentAdapter.getURL(extnLollipopConfig.TOOLBOX_IFRAME_PATH);
	const toolboxContent = useRef<HTMLElement>(null);
	const [iframe, setIframe] = useState<ToolboxAdapterIframeHost | null>(null);
	const initialContext = useRef<ToolboxTextContext>(textContext);
	const isPreviouslySetIdle = useRef(false);
	const handleResize = useCallback(
		(size: ToolboxSize) => {
			onResize(size);
			// NOTE: mainly update drag area of the card
			setTimeout(() => moveCardIntoViewport());
		},
		[moveCardIntoViewport, onResize]
	);
	const handleClipboardWrite = useCallback(
		(_, meta: ToolboxClipboardWriteMeta) => onClipboardWrite(meta),
		[onClipboardWrite]
	);
	const trackEvent = useCallback(
		(event: ToolboxMonitoringEvent) => TrackerAdapter.trackToolboxEvent(cardId, event),
		[cardId]
	);

	useEffect(() => iframe?.updateToolboxActions(actionsConfig), [iframe, actionsConfig]);

	useEffect(() => {
		if (!iframe || textContext === initialContext.current) {
			return;
		}
		iframe.updateTextContext(textContext);
	}, [textContext, iframe]);

	useEffect(() => {
		if (isIdle) {
			iframe?.setIdle(true);
			isPreviouslySetIdle.current = true;
		} else {
			if (isPreviouslySetIdle.current) {
				iframe?.setIdle(false);
				isPreviouslySetIdle.current = false;
			}
		}
	}, [iframe, isIdle]);

	useEffect(() => {
		// NOTE: In case the card is opened with a different mode and then switched to
		//       "toolbox", the trigger type isn't set. We have to rely on the boolean
		//       value `isKeyboardNavigationEnabled` then.
		const triggerType: ToolboxTriggerType = isKeyboardNavigationEnabled ? "keyboard" : preliminaryTriggerType;

		const { current: context } = initialContext;
		const colorScheme: ColorScheme = hasDarkBackground ? "dark" : "light";
		const options: ToolboxExternalRenderOptions = {
			setTextHighlight: (type: ToolboxTextSelectionType, range: [number, number], isPreview: boolean) =>
				setTextHighlight(type, range, isPreview),
			onMonitoringEvent: trackEvent,
			onResize: handleResize,
			onClipboardWrite: handleClipboardWrite,
			enableInitialFocus: triggerType === "keyboard",
			focusSearchField: triggerType !== "dblclick",
			colorScheme,
			context,
			theme,
			user,
			onActionClick,
			onPluginSelect,
			close,
			onApply,
			removeTextHighlight,
		};

		if (toolboxContent.current) {
			const detectedLanguages: DetectedSentenceLanguage[] = [];
			const sentenceRangeObjects: SentenceRange[] = sentenceRanges.map(([start, end]) => ({
				detectedLanguages: [...detectedLanguages],
				length: end - start,
				start,
				end,
			}));
			const iframeOptions: ToolboxHostContext = {
				sentenceRanges: sentenceRangeObjects,
				uri: pageUri,
				copyPasteSource,
				triggerType,
				colorScheme,
				editorText,
				inhouseOnly,
				uiLanguage,
				pageSource,
				textFieldType,
				textFieldCapabilities,
				writingSessionId,
				errorCount,
			};
			if (context.locale) {
				iframeOptions.textLocale = context.locale;
			}

			const iframeHostConfig: ToolboxAdapterIframeHostInitConfig = {
				textfield: textfieldElement,
				mount: toolboxContent.current,
				url: toolboxIframeUrl,
				iframeOptions,
				options,
			};

			if (selectedSkill) {
				iframeHostConfig.selectedSkill = selectedSkill;
			}

			if (textfieldElement.ownerDocument !== toolboxContent.current.ownerDocument) {
				iframeHostConfig.eventTarget = textfieldElement.ownerDocument;
			}

			const instance = ToolboxAdapterIframeHost.init(iframeHostConfig);
			setIframe(instance);
			setTimeout(() => moveCardIntoViewport());

			return () => {
				instance.unmount();
			};
		}
	}, [
		user,
		pageSource,
		pageUri,
		theme,
		close,
		onApply,
		trackEvent,
		handleResize,
		setTextHighlight,
		removeTextHighlight,
		hasDarkBackground,
		textfieldElement,
		toolboxIframeUrl,
		copyPasteSource,
		sentenceRanges,
		inhouseOnly,
		editorText,
		uiLanguage,
		selectedSkill,
		preliminaryTriggerType,
		isKeyboardNavigationEnabled,
		textFieldType,
		textFieldCapabilities,
		onPluginSelect,
		moveCardIntoViewport,
		handleClipboardWrite,
		writingSessionId,
		onActionClick,
		errorCount,
	]);

	useEffect(() => {
		if (selectedSkill) {
			trackEvent({ name: "toolbox:action", data: `select_plugin:${selectedSkill}` });
		}
	}, [selectedSkill, trackEvent]);

	return (
		<LTCompToolboxContent
			className={classes(isIdle && `${extnPrefix}-toolbox-content--is-idle`)}
			ref={toolboxContent}
		/>
	);
};

export default ToolboxContent;
