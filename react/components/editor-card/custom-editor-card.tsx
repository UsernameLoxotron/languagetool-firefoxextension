import React, { forwardRef, useCallback, useState } from "react";
import { Props } from "./editor-card";
import CustomCardBase, { CardBaseRef } from "../card-base/custom-card-base";
import type { CustomCardBaseProps } from "../card-base/custom-card-base";

const CustomEditorCard = forwardRef<CardBaseRef, Props>(function EditorCard(
	{
		initialContentProps,
		mode,
		root,
		forwardUpdateContentFn,
		forwardUpdateTextContextFn,
		forwardUpdateActionsConfigFn,
		forwardSetCardIdleFn,
		customEditorCard,
		backdropRoot,
		updatePosition,
		onDetachCard,
		moveIntoViewport,
		...cardBaseProps
	},
	cardBaseRef
) {
	const [isToolboxSentenceNavigationVisible, onToolboxSentenceNavigationVisibilityChange] = useState(false);
	const [customProps, setCustomProps] = useState<CustomCardBaseProps>({
		borderRadius: undefined,
		className: "",
		mode,
		onToolboxSentenceNavigationVisibilityChange,
	});
	const setCustomBaseCardProps = useCallback(
		(newProps: Partial<CustomCardBaseProps>) => setCustomProps((current) => ({ ...current, ...newProps })),
		[]
	);

	return (
		<CustomCardBase
			backdropRoot={backdropRoot}
			onDetachCard={onDetachCard}
			updatePosition={updatePosition}
			moveIntoViewport={moveIntoViewport}
			{...customProps}
			ref={cardBaseRef}
		>
			{customEditorCard?.render?.({
				isToolboxSentenceNavigationVisible,
				initialContentProps,
				mode,
				root,
				forwardUpdateContentFn,
				forwardUpdateTextContextFn,
				forwardUpdateActionsConfigFn,
				forwardSetCardIdleFn,
				cardBaseProps,
				cardBaseRef,
				setCustomBaseCardProps,
			})}
		</CustomCardBase>
	);
});

export default CustomEditorCard;
