import React, { useState, useEffect, useRef, useCallback, useMemo, forwardRef } from "react";
import type { ForwardRefExoticComponent, ForwardedRef } from "react";
import type { ToolboxActionsConfig, ToolboxTextContext } from "@advanced-toolbox/types";
import CardBase, { type CardBaseRef, type Props as CardBaseProps } from "../card-base/card-base";
import ErrorContent, { type Props as ErrorContentProps, isErrorContentProps } from "../error-content/error-content";
import RephraseContent, {
	type Props as RephraseContentProps,
	isRephraseContentProps,
} from "../rephrase-content/rephrase-content";
import ToolboxContent, {
	type BaseProps as ToolboxContentProps,
	isToolboxContentBaseProps,
} from "../toolbox-content/toolbox-content";
import LoadingContent from "../loading-content/loading-content";
import ScrollableArea from "../scrollable-area/scrollable-area";
import { EditorCardContextProvider } from "./context";
import type { CardMode } from "../../../ts-types/common";
import type { SelectionInfo } from "../../../content/inputAreaWrapper";
import type { CustomCardBaseProps } from "../card-base/custom-card-base";

export type NavigationDirection = "previous" | "next";

export interface FooterProps {
	mode: CardMode | undefined;
	isIdle: boolean;
	userCanNavigate: boolean;
	disableNavigatePrevBtn: boolean;
	disableNavigateNextBtn: boolean;
	onNavigateError: (direction: NavigationDirection) => void;
	onNavigateSentence: (direction: NavigationDirection) => void;
}

type ContentPropsMap = { paraphrase: RephraseContentProps; correct: ErrorContentProps; toolbox: ToolboxContentProps };

export type UsePropsByModeFn<R = void> = <T extends CardMode>(
	previousMode: CardMode | undefined,
	mode: T | undefined,
	props: (T extends keyof ContentPropsMap ? ContentPropsMap[T] : never) | null,
	cardId: string
) => R;

export type RetrieveUpdateContentFn = (fn: UsePropsByModeFn) => void;

export type UpdateTextContextFn = (t: ToolboxTextContext) => void;

export type UpdateActionsConfigFn = (t: ToolboxActionsConfig) => void;

export type SetCardIdleFn = (t: boolean) => void;

export type InitialContentProps = RephraseContentProps | ErrorContentProps | ToolboxContentProps | null;

export type CustomCardProps = {
	initialContentProps: InitialContentProps;
	mode: CardMode | undefined;
	root: HTMLElement;
	forwardUpdateContentFn: RetrieveUpdateContentFn;
	forwardUpdateTextContextFn: (fn: UpdateTextContextFn) => void;
	forwardUpdateActionsConfigFn: (fn: UpdateActionsConfigFn) => void;
	forwardSetCardIdleFn: (fn: SetCardIdleFn) => void;
	cardBaseRef: ForwardedRef<CardBaseRef>;
	isToolboxSentenceNavigationVisible: boolean;
	cardBaseProps: Pick<
		CardBaseProps,
		| "cardId"
		| "type"
		| "isPremium"
		| "disablePremiumTeaser"
		| "className"
		| "getPositionMode"
		| "keyboardNavigationEnabled"
		| "keyboardEventTarget"
		| "onForceCardOpenChange"
		| "onModeChange"
		| "onSentenceHighlightChange"
		| "triggerType"
	>;
	setCustomBaseCardProps?: (props: Partial<CustomCardBaseProps>) => void;
};

export type CustomEditorCardType = ForwardRefExoticComponent<CustomCardProps & React.RefAttributes<CardBaseRef>> & {
	render?: (props: CustomCardProps) => JSX.Element;
};

export type Props = CardBaseProps &
	Omit<FooterProps, "mode" | "userCanNavigate" | "isIdle" | "disableNavigatePrevBtn" | "disableNavigateNextBtn"> & {
		initialContentProps: InitialContentProps;
		forwardUpdateContentFn: RetrieveUpdateContentFn;
		forwardUpdateTextContextFn: (fn: UpdateTextContextFn) => void;
		forwardUpdateActionsConfigFn: (fn: UpdateActionsConfigFn) => void;
		forwardSetCardIdleFn: (fn: SetCardIdleFn) => void;
		customEditorCard?: CustomEditorCardType;
		selectionInfo?: SelectionInfo;
	};

const useGetContent: UsePropsByModeFn<React.ReactElement | null> = (previousMode, mode, props, cardId) => {
	const getComponent = useCallback(() => {
		if (props === null) {
			return <LoadingContent />;
		} else if (mode === "paraphrase" && isRephraseContentProps(props)) {
			if (previousMode === "correct" && props.synonymsData) {
				props.synonymsData.wordIsErroneous = true;
			}

			return <RephraseContent {...props} />;
		} else if (mode === "correct" && isErrorContentProps(props)) {
			return <ErrorContent {...props} />;
		} else if (mode === "toolbox" && isToolboxContentBaseProps(props)) {
			return <ToolboxContent {...props} cardId={cardId} />;
		} else {
			throw new Error(`Invalid card mode "${mode}" passed in`);
		}
	}, [previousMode, mode, props, cardId]);
	const [currentContent, setCurrentContent] = useState<React.ReactElement | null>(getComponent());

	useEffect(() => {
		setCurrentContent(getComponent());
	}, [getComponent]);

	return currentContent;
};

const EditorCard = forwardRef<CardBaseRef, Props>(function EditorCard(
	{
		initialContentProps,
		mode,
		root,
		forwardUpdateContentFn,
		forwardUpdateTextContextFn,
		forwardUpdateActionsConfigFn,
		forwardSetCardIdleFn,
		...cardBaseProps
	},
	cardBaseRef
) {
	const [contentProps, setContentProps] = useState<InitialContentProps>(initialContentProps);
	const [previousMode, setPreviousMode] = useState<CardMode | undefined>();
	const [currentMode, setCurrentMode] = useState<CardMode | undefined>(mode);
	const { current: updateContent } = useRef<UsePropsByModeFn>((previousMode, mode, props) => {
		setPreviousMode(previousMode);
		setCurrentMode(mode);
		setContentProps(props);
	});
	const updateTextContext = useCallback(
		(newTextContext: ToolboxTextContext) => {
			if (isToolboxContentBaseProps(contentProps)) {
				setContentProps({ ...contentProps, textContext: newTextContext });
			}
		},
		[contentProps]
	);
	const updateActionsConfig = useCallback(
		(newActionsConfig: ToolboxActionsConfig) => {
			if (isToolboxContentBaseProps(contentProps)) {
				setContentProps({ ...contentProps, actionsConfig: newActionsConfig });
			}
		},
		[contentProps]
	);

	const setCardIdle = useCallback(
		(flag: boolean) => {
			if (isToolboxContentBaseProps(contentProps) || isErrorContentProps(contentProps)) {
				setContentProps({ ...contentProps, isIdle: flag });
			} else if (isRephraseContentProps(contentProps) && contentProps.paraphrasingsData) {
				setContentProps({
					...contentProps,
					paraphrasingsData: { ...contentProps.paraphrasingsData, isIdle: flag },
				});
			}
		},
		[contentProps]
	);

	const content = useGetContent(previousMode, currentMode, contentProps, cardBaseProps.cardId);

	useEffect(() => {
		forwardUpdateContentFn(updateContent);
	}, [forwardUpdateContentFn, updateContent]);

	useEffect(() => {
		forwardUpdateTextContextFn(updateTextContext);
	}, [forwardUpdateTextContextFn, updateTextContext]);

	useEffect(() => {
		forwardUpdateActionsConfigFn(updateActionsConfig);
	}, [forwardUpdateActionsConfigFn, updateActionsConfig]);

	useEffect(() => {
		forwardSetCardIdleFn(setCardIdle);
	}, [forwardSetCardIdleFn, setCardIdle]);

	const editorCardContextValue = useMemo(
		() => ({ disablePremiumTeaser: cardBaseProps.disablePremiumTeaser, isLoading: contentProps === null }),
		[cardBaseProps.disablePremiumTeaser, contentProps]
	);

	return (
		<EditorCardContextProvider value={editorCardContextValue}>
			<CardBase {...cardBaseProps} mode={currentMode} ref={cardBaseRef} root={root}>
				<ScrollableArea scrollerClassName="lt-comp-editor-card__content">{content}</ScrollableArea>
			</CardBase>
		</EditorCardContextProvider>
	);
});

export default EditorCard;
